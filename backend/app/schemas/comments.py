from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field, field_validator


class CommentCreate(BaseModel):
    message: str = Field(min_length=1, max_length=2000)

    model_config = ConfigDict(extra="forbid")

    @field_validator("message")
    @classmethod
    def message_must_not_be_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Message cannot be blank")
        return value


class CommentRead(BaseModel):
    id: int
    ticket_id: int
    author_id: int
    author_name: str
    message: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CommentList(BaseModel):
    items: list[CommentRead]
    total: int
    page: int
    page_size: int
