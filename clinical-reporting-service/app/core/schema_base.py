"""Shared Pydantic base for request/response schemas.

Domino's APIs mark most array fields as optional and frequently send an explicit
``null`` where a list is expected. Pydantic rejects ``null`` for a non-optional
list field (the field default only applies when the key is absent), so this base
coerces an incoming ``null`` to ``[]`` for any list-typed field before
validation. Consumers therefore always receive an iterable list, and models stay
tolerant of the upstream's loose shapes (``extra="allow"`` keeps unknown fields).
"""

import types
import typing

from pydantic import BaseModel, ConfigDict, model_validator


def _is_list_field(annotation: typing.Any) -> bool:
    """Return True if the annotation is a list, or an Optional/Union containing one."""
    origin = typing.get_origin(annotation)
    if origin is list:
        return True
    if origin is typing.Union or origin is types.UnionType:
        return any(_is_list_field(arg) for arg in typing.get_args(annotation))
    return False


class NullSafeModel(BaseModel):
    """Base model that passes unknown fields through and treats a null list as empty."""

    model_config = ConfigDict(extra="allow")

    @model_validator(mode="before")
    @classmethod
    def _coerce_null_lists(cls, data: typing.Any) -> typing.Any:
        """Replace an explicit null with [] for any list-typed field, by name or alias."""
        if not isinstance(data, dict):
            return data
        coerced: dict | None = None
        for name, field in cls.model_fields.items():
            if not _is_list_field(field.annotation):
                continue
            for key in {name, field.alias} - {None}:
                if data.get(key, "") is None:
                    if coerced is None:
                        coerced = dict(data)
                    coerced[key] = []
        return coerced if coerced is not None else data
