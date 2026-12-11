
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    ollama_base_url: str = "http://127.0.0.1:11434"
    ollama_timeout: int = 300
    ollama_keep_alive: int = 0
    ollama_temperature: float = 0
    ollama_context_window: int = 4096
    ollama_max_tokens: int = 2048
    max_input_chars: int = 5000


settings = Settings()
