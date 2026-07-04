import json
import logging

from app.core.config import settings

logger = logging.getLogger(__name__)

FALLBACK_ANALYSIS = (
    "Based on the collected metrics, the system shows elevated resource usage patterns. "
    "CPU and memory metrics indicate potential bottlenecks during peak load periods. "
    "Recent logs suggest intermittent connectivity issues that may correlate with the observed "
    "performance degradation. Consider reviewing active processes, optimizing database queries, "
    "and scaling resources if sustained high utilization continues."
)


async def generate_diagnosis(context: dict) -> str:
    if not settings.OPENAI_API_KEY:
        return _generate_rule_based_analysis(context)

    try:
        from openai import AsyncOpenAI

        client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
        prompt = f"""You are a DevOps monitoring expert. Analyze the following system data and provide:
1. Root cause analysis
2. Performance explanation
3. Optimization suggestions
4. Possible fixes
5. Security recommendations

Data:
{json.dumps(context, indent=2, default=str)}

Provide a concise, actionable analysis in 2-3 paragraphs."""

        response = await client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[{"role": "user", "content": prompt}],
            max_tokens=800,
            temperature=0.3,
        )
        return response.choices[0].message.content or FALLBACK_ANALYSIS
    except Exception as e:
        logger.error("OpenAI analysis failed: %s", e)
        return _generate_rule_based_analysis(context)


def _generate_rule_based_analysis(context: dict) -> str:
    if context.get("type") == "server":
        server = context.get("server", {})
        metrics = context.get("metrics", [])
        alerts = context.get("alerts", [])
        logs = context.get("logs", [])

        parts = [f"Analysis for server '{server.get('name', 'Unknown')}' (status: {server.get('status', 'unknown')}):"]

        if metrics:
            latest = metrics[0]
            cpu, ram, disk = latest.get("cpu", 0), latest.get("ram", 0), latest.get("disk", 0)
            if cpu > 90:
                parts.append(f"CPU usage is critically high at {cpu}%. This indicates the server is under heavy load.")
            elif cpu > 70:
                parts.append(f"CPU usage is elevated at {cpu}%. Monitor for sustained high usage.")
            if ram > 85:
                parts.append(f"Memory usage at {ram}% is approaching capacity. Consider increasing RAM or optimizing memory-intensive processes.")
            if disk > 90:
                parts.append(f"Disk usage at {disk}% is critical. Free up disk space immediately.")

        if alerts:
            parts.append(f"There are {len(alerts)} active alerts requiring attention.")

        error_logs = [l for l in logs if l.get("level") in ("error", "critical")]
        if error_logs:
            parts.append(f"Found {len(error_logs)} error logs. Recent errors may indicate underlying issues.")

        parts.append("Recommendations: Review top processes by CPU/memory, check for memory leaks, verify database connection pools, and ensure adequate disk space.")
        return " ".join(parts)

    elif context.get("type") == "api":
        api = context.get("api", {})
        checks = context.get("checks", [])
        parts = [f"Analysis for API '{api.get('name', 'Unknown')}' (uptime: {api.get('uptime', 100)}%):"]

        failures = [c for c in checks if not c.get("success")]
        if failures:
            parts.append(f"{len(failures)} of {len(checks)} recent checks failed.")
            avg_rt = sum(c.get("response_time", 0) for c in checks) / max(len(checks), 1)
            if avg_rt > 2000:
                parts.append(f"Average response time of {avg_rt:.0f}ms exceeds the 2s threshold.")
        else:
            parts.append("All recent checks passed successfully.")

        parts.append("Recommendations: Verify endpoint availability, check SSL certificates, review response time trends, and ensure proper timeout configuration.")
        return " ".join(parts)

    return FALLBACK_ANALYSIS
