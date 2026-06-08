Generate a professional Pull Request title and description for the changes made.

## Issue
**Title:** {issue_title}
**Number:** #{issue_number}
**URL:** {issue_url}

## Changes Made
{diff}

## Fix Summary
{fix_summary}

## Validation Results
{validation_summary}

## Your Task
Generate a PR with:

1. **Title**: Concise, following conventional commit style (e.g., "fix: resolve panic in middleware chain" or "feat: add custom validator for email format")

2. **Body**: Professional PR description with these sections:
   - **Summary**: What this PR does and why
   - **Changes**: Bullet list of specific changes made
   - **Testing**: How the changes were validated
   - **Related Issue**: Link to the GitHub issue (Fixes #{issue_number})

Match the style of existing PRs in the repository. Keep it clear and professional.
