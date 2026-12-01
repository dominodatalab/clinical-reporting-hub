# Clinical Reporting Hub — Domino compute environment
# FastAPI backend + Vite/React frontend, served together as a Domino App
# Compatible with Domino Data Lab compute environments
#
# Required Domino Environment Base Image: python:3.13-slim-trixie

LABEL maintainer="Domino Data Lab"
LABEL description="Clinical Reporting Hub"
ARG EXTENSION_VERSION=${EXTENSION_VERSION:-main}
LABEL version=$EXTENSION_VERSION

ARG GITHUB_ORG=cerebrotech
ARG REPO=clinical-reporting-hub-dev
ARG DUSER=ubuntu
ARG DGROUP=ubuntu
ARG DEBIAN_FRONTEND=noninteractive

ENV DOMINO_USER=$DUSER
ENV DOMINO_GROUP=$DGROUP
ENV HOME=/home/${DOMINO_USER}

# Set Python environment variables
ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

#
# Add Domino requirements
#
RUN apt-get update && \
    apt-get install -y \
        apt-utils \
    # C toolchain for any backend packages that build from source (e.g. reportlab accel)
        build-essential \
        gcc \
    # Requirements for Domino executions
        curl \
        procps \
    # Requirements for node installation
        ca-certificates \
    # Requirement for cloning the extension / FE deps installation
        git

#
# Add Domino user
#
RUN if ! id 12574 >/dev/null 2>&1; then \
        groupadd -g 12574 ${DOMINO_GROUP}; \
        useradd -u 12574 -g 12574 -m -N -s /bin/bash ${DOMINO_USER}; \
    fi

RUN chown -R ${DOMINO_USER}:${DOMINO_GROUP} "${HOME}"

WORKDIR ${HOME}

#
# Fetch the extension at the requested version
#
RUN test -n "$EXTENSION_VERSION" || (echo "EXTENSION_VERSION build arg is empty" && exit 1)
RUN --mount=type=secret,id=git_token \
    git -c credential.helper='!f() { test -s /run/secrets/git_token && printf "username=x-access-token\npassword=%s\n" "$(cat /run/secrets/git_token)"; }; f' \
        clone "https://github.com/${GITHUB_ORG}/${REPO}.git" && \
    cd "$REPO" && git checkout "$EXTENSION_VERSION"
RUN chown -R ${DOMINO_USER}:${DOMINO_GROUP} "${HOME}/${REPO}"

WORKDIR ${HOME}/${REPO}

#
# Install frontend dependencies and build the SPA
#

# Install nodejs 20
RUN curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
 && apt-get install -y nodejs

# Install npm packages and build the frontend (emits clinical-reporting-ui/dist).
RUN cd clinical-reporting-ui && npm ci && npm run build

# Record where the baked UI build lives so app.sh can serve it in --prod
ENV STATIC_DIR_IMAGE=${HOME}/${REPO}/clinical-reporting-ui/dist

#
# Install backend dependencies with uv (from pyproject.toml + uv.lock)
#
USER ${DOMINO_USER}
ENV PATH="${HOME}/.local/bin:${PATH}"
# Pin the uv project environment to a fixed path baked into the image. At
# runtime the App runs from /mnt/code; without this, uv would create a fresh
# .venv in the project folder on every start instead of reusing this one.
ENV UV_PROJECT_ENVIRONMENT=${HOME}/${REPO}/clinical-reporting-service/.venv
ENV SERVICE_DIR_IMAGE=${HOME}/${REPO}/clinical-reporting-service
RUN curl -LsSf https://astral.sh/uv/install.sh | sh
RUN cd clinical-reporting-service && uv sync --locked --no-dev

USER root

# allow model endpoint builds to succeed -- /mnt is a slim-image pre-existing dir
# and Domino builds create directories inside it, which fails when it's owned by another user
RUN chmod 777 /mnt

# Cleanup after apt package installs
RUN rm -rf /var/lib/apt/lists/*

# allow Domino builds to succeed -- permission errors with certain directory operations without this
USER ${DOMINO_USER}
