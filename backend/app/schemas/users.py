from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator

from app.models.user import UserRole
from app.schemas.auth import UserRead


class UserList(BaseModel):
    items: list[UserRead]
    total: int
    page: int
    page_size: int


class UserRoleUpdate(BaseModel):
    role: UserRole

    model_config = ConfigDict(extra="forbid")


class UserActiveUpdate(BaseModel):
    is_active: bool = Field(strict=True)

    model_config = ConfigDict(extra="forbid")


class ProfileUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=1, max_length=100)
    email: EmailStr | None = None
    current_password: str | None = Field(default=None, min_length=1)
    new_password: str | None = Field(default=None, min_length=8, max_length=128)

    model_config = ConfigDict(extra="forbid")

    @model_validator(mode="after")
    def validate_update(self):
        if not self.model_fields_set:
            raise ValueError("Provide at least one profile field to update")
        if any(getattr(self, field) is None for field in self.model_fields_set):
            raise ValueError("Profile fields cannot be null")
        if (self.current_password is None) != (self.new_password is None):
            raise ValueError("Current and new passwords must be provided together")
        if self.full_name is not None:
            self.full_name = self.full_name.strip()
            if not self.full_name:
                raise ValueError("Full name cannot be blank")
        return self
