# Ansible Automation Suite

Complete Infrastructure as Code (IaC) automation for provisioning, securing, deploying, monitoring, backing up, rolling back, and recovering the **Expense Tracker** platform across Ubuntu 24.04 LTS environments.

See the comprehensive deployment and operations guide in [ANSIBLE.md](../ANSIBLE.md).

## Quick Commands

```bash
cd ansible
ansible-galaxy collection install -r requirements.yml
ansible-playbook -i inventory/production.ini playbooks/site.yml --ask-vault-pass
```
