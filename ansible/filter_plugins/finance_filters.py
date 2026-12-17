#!/usr/bin/python
"""Custom Jinja2 filter helpers for Expense Tracker Ansible templates."""


def sanitize_env_value(value):
    """Strip newlines from secret/config values written to dotenv files."""
    if value is None:
        return ""
    return str(value).replace("\r", "").replace("\n", "")


def format_prometheus_target(host, port):
    """Format a host:port string for Prometheus static_configs."""
    return f"{host}:{int(port)}"


class FilterModule:
    """Expose custom Ansible Jinja2 filters."""

    def filters(self):
        return {
            "sanitize_env_value": sanitize_env_value,
            "format_prometheus_target": format_prometheus_target,
        }
