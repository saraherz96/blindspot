
import json
import time
import httpx
import psutil

BASE_URL = "http://127.0.0.1:11434"

memory = psutil.virtual_memory()

print("=== SYSTEM RESOURCES ===")
print(f"Total RAM: {memory.total / 1024**3:.2f} GB")
print(f"Available RAM: {memory.available / 1024**3:.2f} GB")

# Discover installed models
response = httpx.get(
    f"{BASE_URL}/api/tags",
    timeout=10
)
response.raise_for_status()

models = response.json().get("models", [])

if not models:
    raise RuntimeError("No local models installed.")

print("\n=== AVAILABLE MODELS ===")

for index, model in enumerate(models):
    print(f"{index}: {model['name']}")

index = int(input("\nSelect model number: "))
model_name = models[index]["name"]

prompt = """
Extract structured information from the
following client discovery conversation.

Return only JSON with these keys:
- goals
- systems
- requirements
- constraints

Client conversation:
We are a retail company. We want an AI agent
that automates customer service using WhatsApp
and Salesforce. Our budget is 15000 USD.
We want to launch in two months.

Do not invent information.
"""

print(f"\nTesting model: {model_name}")

start = time.perf_counter()

response = httpx.post(
    f"{BASE_URL}/api/generate",
    json={
        "model": model_name,
        "prompt": prompt,
        "format": "json",
        "stream": False,
        "keep_alive": 0,
        "options": {
            "temperature": 0,
            "num_ctx": 2048,
            "num_predict": 512
        }
    },
    timeout=300
)

response.raise_for_status()

result = json.loads(response.json()["response"])

elapsed = time.perf_counter() - start

print("\n=== EXTRACTION RESULT ===")
print(json.dumps(result, indent=2))

print(f"\nProcessing time: {elapsed:.2f} seconds")
print("Local inference successful.")
