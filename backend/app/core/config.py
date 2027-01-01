"""Application configuration for the BriefReady API."""

from functools import lru_cache
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "BriefReady API"
    app_env: str = "development"
    app_version: str = "0.6.0"
    api_prefix: str = "/api"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Supabase configuration (service role key is strictly server-side)
    supabase_url: str = Field(default="", description="Supabase project URL")
    supabase_anon_key: str = Field(default="", description="Supabase publishable anon key")
    supabase_service_role_key: str = Field(
        default="", description="Supabase service role key (server-side only)"
    )

    # AI provider
    gemini_api_key: str = Field(default="", description="Google Gemini API key")
    gemini_model: str = "gemini-3.5-flash-lite"

    # Email notification providers (strictly server-side)
    email_provider: str = Field(default="resend", description="'resend' or 'brevo'")
    resend_api_key: str = Field(default="")
    brevo_api_key: str = Field(default="")
    notification_from_email: str = Field(default="noreply@example.com")

    # Default expiry for generated questionnaire / brief access tokens (hours)
    questionnaire_token_ttl_hours: int = 168

    # Optional dedicated HMAC secret for signing server-generated public AI intake bundles
    # (falls back to SUPABASE_SERVICE_ROLE_KEY strictly server-side if unset)
    intake_signing_secret: str = Field(default="")

    @property
    def effective_signing_secret(self) -> str:
        return self.intake_signing_secret.strip() or self.supabase_service_role_key.strip()

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def supabase_configured(self) -> bool:
        return bool(self.supabase_url.strip() and self.supabase_anon_key.strip())


@lru_cache
def get_settings() -> Settings:
    """Return cached settings instance."""
    return Settings()
