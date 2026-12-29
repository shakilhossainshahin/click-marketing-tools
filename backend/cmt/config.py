"""Settings read from environment variables (see .env.example). Never expose server keys to the browser."""
from functools import lru_cache
from pydantic import AliasChoices, Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    root_domain: str = "clickmarketingtools.com"
    # Public project values (not secrets) are built in so the app works before env vars are set.
    supabase_url: str | None = "https://kyonfdjhulqeshteluzk.supabase.co"
    # New-style keys (sb_publishable_..., sb_secret_...). The legacy anon/service_role names still work.
    supabase_publishable_key: str | None = Field(default="sb_publishable_Z2SXVUdh5VqE-J4rhldKJw_bvaOTMxd", validation_alias=AliasChoices("SUPABASE_PUBLISHABLE_KEY", "SUPABASE_ANON_KEY"))
    supabase_secret_key: str | None = Field(default=None, validation_alias=AliasChoices("SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY"))  # server only
    trial_days: int = 14
    default_currency: str = "BDT"
    vat_percent: int = 0  # 0 = VAT line hidden

    @property
    def has_database(self) -> bool:
        """True once the project URL and at least the publishable key are set (public reads work)."""
        return bool(self.supabase_url and (self.supabase_secret_key or self.supabase_publishable_key))

    @property
    def can_write(self) -> bool:
        return bool(self.supabase_url and self.supabase_secret_key)


@lru_cache
def get_settings() -> Settings:
    return Settings()
