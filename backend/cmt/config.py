"""Settings read from environment variables (see .env.example). Never expose server keys to the browser."""
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    root_domain: str = "clickmarketingtools.com"
    supabase_url: str | None = None
    supabase_anon_key: str | None = None
    supabase_service_role_key: str | None = None  # server only
    trial_days: int = 14
    default_currency: str = "BDT"
    vat_percent: int = 0  # 0 = VAT line hidden

    @property
    def has_database(self) -> bool:
        return bool(self.supabase_url and self.supabase_service_role_key)


@lru_cache
def get_settings() -> Settings:
    return Settings()
