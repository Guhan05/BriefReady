#!/usr/bin/env python3
"""
Security check script for BriefReady backend.
Run with: python scripts/security_check.py
"""

import subprocess
import sys
import os

def run_command(cmd: list[str], description: str) -> bool:
    """Run a command and return success status"""
    print(f"\n{'='*60}")
    print(f"Running: {description}")
    print(f"Command: {' '.join(cmd)}")
    print(f"{'='*60}")
    
    try:
        result = subprocess.run(cmd, check=True, capture_output=True, text=True)
        print(result.stdout)
        if result.stderr:
            print(f"STDERR: {result.stderr}")
        return True
    except subprocess.CalledProcessError as e:
        print(f"FAILED: {e}")
        print(f"STDOUT: {e.stdout}")
        print(f"STDERR: {e.stderr}")
        return False


def main():
    """Run all security checks"""
    checks = [
        (["pip-audit", "-r", "requirements.txt"], "Dependency vulnerability scan (pip-audit)"),
        (["safety", "check", "-r", "requirements.txt"], "Dependency vulnerability scan (safety)"),
        (["bandit", "-r", "app/", "-f", "json", "-o", "bandit-report.json"], "Static analysis (bandit)"),
        (["python", "-m", "pytest", "tests/", "-v", "--tb=short"], "Run tests"),
    ]
    
    all_passed = True
    
    for cmd, description in checks:
        if not run_command(cmd, description):
            all_passed = False
    
    print(f"\n{'='*60}")
    if all_passed:
        print("✅ All security checks passed!")
        return 0
    else:
        print("❌ Some security checks failed!")
        return 1


if __name__ == "__main__":
    sys.exit(main())