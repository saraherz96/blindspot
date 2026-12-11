
import psutil


class SystemDetector:

    def detect(self) -> dict:

        memory = psutil.virtual_memory()

        total_ram = round(
            memory.total / 1024**3, 2
        )

        available_ram = round(
            memory.available / 1024**3, 2
        )

        if available_ram >= 10:

            mode = "local_full"
            recommended_model = "llama3.1:8b"

        elif available_ram >= 5:

            mode = "local_lite"
            recommended_model = "llama3.2:3b"

        elif available_ram >= 3:

            mode = "local_lite"
            recommended_model = "llama3.2:1b"

        else:

            mode = "graph_only"
            recommended_model = None

        return {
            "total_ram_gb": total_ram,
            "available_ram_gb": available_ram,
            "memory_usage_percent": memory.percent,
            "cpu_cores": psutil.cpu_count(
                logical=False
            ),
            "logical_processors": psutil.cpu_count(),
            "recommended_mode": mode,
            "recommended_model": recommended_model,
            "recommendation_is_estimate": True
        }


system_detector = SystemDetector()
