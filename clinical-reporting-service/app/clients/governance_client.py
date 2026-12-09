"""Typed client for the Domino Governance API (/api/governance/v1).

Wraps the raw HTTP client (app.core.domino_client) and parses every response
into the schemas in app.clients.schemas.governance, so services consume typed
models instead of raw dicts.
"""

from pydantic import TypeAdapter

from app.clients.schemas import governance as g
from app.core import domino_client as domino

_GOV = "/api/governance/v1"

_approval_list = TypeAdapter(list[g.Approval])
_gate_list = TypeAdapter(list[g.Gate])


class GovernanceClient:
    """Typed accessor for governance bundles, policies, findings, etc."""

    async def list_bundles(self, limit: int = 200, offset: int = 0) -> g.PaginatedBundles:
        """
        Lists all bundles in the Domino Governance API.

        Args:
            limit (int): Maximum number of bundles to return. Default is 200.
            offset (int): Number of bundles to skip before starting to collect the result set. Default is 0.

        Returns:
            g.PaginatedBundles: A paginated list of bundles.
        """
        data = await domino.get(f"{_GOV}/bundles", params={"limit": limit, "offset": offset})
        return g.PaginatedBundles.model_validate(data)

    async def get_bundle(self, bundle_id: str) -> g.Bundle:
        """
        Gets a specific bundle by its id from the Domino Governance API.

        Args:
            bundle_id (str): The id of the bundle to retrieve.

        Returns:
            g.Bundle: The requested bundle.
        """
        data = await domino.get(f"{_GOV}/bundles/{bundle_id}")
        return g.Bundle.model_validate(data)

    async def create_bundle(self, body: g.CreateBundleBody) -> g.Bundle:
        """
        Creates a new bundle in the Domino Governance API.

        Args:
            body (g.CreateBundleBody): The details of the bundle to be created.

        Returns:
            g.Bundle: The created bundle.
        """
        data = await domino.post(f"{_GOV}/bundles", json_body=body.model_dump(exclude_none=True))
        return g.Bundle.model_validate(data)

    async def update_bundle(self, bundle_id: str, body: g.UpdateBundleBody) -> g.Bundle:
        """
        Updates an existing bundle in the Domino Governance API.

        Args:
            bundle_id (str): The id of the bundle to update.
            body (g.UpdateBundleBody): The details to update the bundle with.

        Returns:
            g.Bundle: The updated bundle.
        """
        data = await domino.patch(f"{_GOV}/bundles/{bundle_id}", json_body=body.model_dump(exclude_none=True))
        return g.Bundle.model_validate(data)

    async def get_policy(self, policy_id: str) -> g.Policy:
        """
        Gets a specific policy by its id from the Domino Governance API.

        Args:
            policy_id (str): The id of the policy to retrieve.

        Returns:
            g.Policy: The requested policy.
        """
        data = await domino.get(f"{_GOV}/policies/{policy_id}")
        return g.Policy.model_validate(data)

    async def list_policy_overviews(self, limit: int = 200) -> g.PaginatedPolicyOverviews:
        """
        Lists all policy overviews in the Domino Governance API.

        Args:
            limit (int): The maximum number of policy overviews to return.

        Returns:
            g.PaginatedPolicyOverviews: A paginated list of policy overviews.
        """
        data = await domino.get(f"{_GOV}/policy-overviews", params={"limit": limit})
        return g.PaginatedPolicyOverviews.model_validate(data)

    async def list_attachment_overviews(self, limit: int = 200) -> g.PaginatedAttachmentOverviews:
        """
        Lists all attachment overviews in the Domino Governance API.

        Args:
            limit (int): The maximum number of attachment overviews to return.

        Returns:
            g.PaginatedAttachmentOverviews: A paginated list of attachment overviews.
        """
        data = await domino.get(f"{_GOV}/attachment-overviews", params={"limit": limit})
        return g.PaginatedAttachmentOverviews.model_validate(data)

    async def get_bundle_approvals(self, bundle_id: str) -> list[g.Approval]:
        """
        Gets all approvals for a specific bundle from the Domino Governance API.

        Args:
            bundle_id (str): The id of the bundle for which to retrieve approvals.

        Returns:
            List[g.Approval]: A list of approvals for the specified bundle.
        """
        data = await domino.get(f"{_GOV}/bundles/{bundle_id}/approvals")
        return _approval_list.validate_python(data)

    async def get_bundle_findings(self, bundle_id: str, limit: int = 200) -> g.PaginatedFindings:
        """
        Gets all findings for a specific bundle from the Domino Governance API.

        Args:
            bundle_id (str): The id of the bundle for which to retrieve findings.
            limit (int): The maximum number of findings to return.

        Returns:
            g.PaginatedFindings: A paginated list of findings for the specified bundle.
        """
        data = await domino.get(f"{_GOV}/bundles/{bundle_id}/findings", params={"limit": limit})
        return g.PaginatedFindings.model_validate(data)

    async def get_bundle_gates(self, bundle_id: str) -> list[g.Gate]:
        """
        Gets all gates for a specific bundle from the Domino Governance API.

        Args:
            bundle_id (str): The id of the bundle for which to retrieve gates.

        Returns:
            List[g.Gate]: A list of gates for the specified bundle.
        """
        data = await domino.get(f"{_GOV}/bundles/{bundle_id}/gates")
        return _gate_list.validate_python(data)

    async def submit_result_to_policy(self, body: g.SubmitResultBody) -> g.ComputedPolicy:
        """
        Submits a result to a policy in the Domino Governance API.

        Args:
            body (g.SubmitResultBody): The result data to submit to the policy.

        Returns:
            g.ComputedPolicy: The computed policy after submitting the result.
        """
        data = await domino.post("/api/governance/v1/rpc/submit-result-to-policy", json_body=body.model_dump())
        return g.ComputedPolicy.model_validate(data)

    async def update_bundle_stage(self, bundle_id: str, stage_id: str, body: dict) -> g.BundleStage:
        """
        Updates a specific stage of a bundle in the Domino Governance API.

        Args:
            bundle_id (str): The id of the bundle containing the stage to update.
            stage_id (str): The id of the stage to update.
            body (dict): The data to update the stage with.

        Returns:
            g.BundleStage: The updated bundle stage.
        """
        data = await domino.patch(f"{_GOV}/bundles/{bundle_id}/stages/{stage_id}", json_body=body)
        return g.BundleStage.model_validate(data)


governance_client = GovernanceClient()
