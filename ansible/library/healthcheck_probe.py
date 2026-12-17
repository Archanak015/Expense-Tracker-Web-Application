#!/usr/bin/python
"""Custom idempotent Ansible module to probe JSON health endpoints."""

import json
from urllib.error import HTTPError, URLError
from urllib.request import urlopen

from ansible.module_utils.basic import AnsibleModule


def main():
    module = AnsibleModule(
        argument_spec={
            "url": {"type": "str", "required": True},
            "expected_status": {"type": "int", "default": 200},
            "timeout": {"type": "int", "default": 10},
        },
        supports_check_mode=True,
    )

    url = module.params["url"]
    expected = module.params["expected_status"]
    timeout = module.params["timeout"]

    if module.check_mode:
        module.exit_json(changed=False, status=expected, msg="Check mode: skipped HTTP probe")

    try:
        with urlopen(url, timeout=timeout) as resp:
            status_code = resp.getcode()
            body = resp.read().decode("utf-8")
            payload = json.loads(body) if body else {}
    except (HTTPError, URLError, ValueError) as exc:
        module.fail_json(msg=f"Health probe failed for {url}: {exc}")

    if status_code != expected:
        module.fail_json(msg=f"Expected HTTP {expected} from {url}, got {status_code}")

    module.exit_json(changed=False, status=status_code, response=payload)


if __name__ == "__main__":
    main()
