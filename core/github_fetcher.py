import requests


def fetch_github_info(github_url: str) -> str:
    if not github_url:
        return ""
    username = github_url.rstrip("/").split("/")[-1]
    headers = {"Accept": "application/vnd.github.v3+json"}
    try:
        profile = requests.get(
            f"https://api.github.com/users/{username}", headers=headers, timeout=10
        ).json()
        repos_raw = requests.get(
            f"https://api.github.com/users/{username}/repos",
            params={"sort": "stars", "per_page": 15},
            headers=headers,
            timeout=10,
        ).json()

        lines = []
        if profile.get("bio"):
            lines.append(f"Bio: {profile['bio']}")
        if profile.get("public_repos"):
            lines.append(f"Public repos: {profile['public_repos']}")

        top = [r for r in repos_raw if isinstance(r, dict) and not r.get("fork")][:6]
        if top:
            lines.append("Notable projects:")
            for r in top:
                entry = f"  - {r['name']}"
                if r.get("description"):
                    entry += f": {r['description']}"
                if r.get("stargazers_count"):
                    entry += f" ({r['stargazers_count']} ★)"
                if r.get("language"):
                    entry += f" [{r['language']}]"
                lines.append(entry)

        return "\n".join(lines)
    except Exception as e:
        print(f"Warning: Could not fetch GitHub info — {e}")
        return ""
