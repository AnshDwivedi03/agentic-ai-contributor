import axios from 'axios';

const GITHUB_API = 'https://api.github.com';

function getHeaders() {
  const token = process.env.GITHUB_TOKEN;
  return {
    Accept: 'application/vnd.github.v3+json',
    'User-Agent': 'agentic-go-contributor',
    ...(token && { Authorization: `token ${token}` }),
  };
}

export function parseGithubUrl(url: string) {
  const matchIssue = url.match(/(?:https?:\/\/)?github\.com\/([^/]+)\/([^/]+)\/issues\/(\d+)/);
  if (matchIssue) {
    return { owner: matchIssue[1], repo: matchIssue[2], number: parseInt(matchIssue[3], 10), type: 'issue' };
  }
  
  const matchRepo = url.match(/(?:https?:\/\/)?github\.com\/([^/]+)\/([^/]+)\/?$/);
  if (matchRepo) {
    return { owner: matchRepo[1], repo: matchRepo[2], type: 'repo' };
  }
  
  throw new Error(`Invalid GitHub URL: ${url}`);
}

export async function fetchIssue(owner: string, repo: string, number: number) {
  try {
    const url = `${GITHUB_API}/repos/${owner}/${repo}/issues/${number}`;
    const res = await axios.get(url, { headers: getHeaders(), timeout: 30000 });
    const data = res.data;

    let comments = [];
    if (data.comments > 0) {
      const cRes = await axios.get(`${url}/comments`, { headers: getHeaders(), timeout: 30000 });
      comments = cRes.data.map((c: any) => ({
        author: c.user?.login || 'unknown',
        body: c.body || '',
        createdAt: c.created_at,
      }));
    }

    const labels = (data.labels || []).map((l: any) => l.name);

    return {
      url: data.html_url,
      owner,
      repo,
      number,
      title: data.title,
      body: data.body || '',
      labels,
      comments,
      state: data.state || 'open',
    };
  } catch (err: any) {
    throw new Error(`GitHub API error: ${err.message}`);
  }
}

export async function fetchRepoIssues(owner: string, repo: string, state: string = 'all', labels?: string) {
  try {
    let url = `${GITHUB_API}/repos/${owner}/${repo}/issues?state=${state}&per_page=50`;
    if (labels) {
      url += `&labels=${encodeURIComponent(labels)}`;
    }
    const res = await axios.get(url, { headers: getHeaders(), timeout: 30000 });
    
    // GitHub API returns PRs as issues, so filter them out
    const issuesOnly = res.data.filter((issue: any) => !issue.pull_request);
    
    return issuesOnly.map((data: any) => ({
      number: data.number,
      title: data.title,
      state: data.state,
      labels: (data.labels || []).map((l: any) => ({ name: l.name, color: l.color })),
      author: data.user?.login || 'unknown',
      createdAt: data.created_at,
      url: data.html_url
    }));
  } catch (err: any) {
    throw new Error(`GitHub API error fetching issues: ${err.message}`);
  }
}

export async function forkRepository(owner: string, repo: string) {
  try {
    const url = `${GITHUB_API}/repos/${owner}/${repo}/forks`;
    const res = await axios.post(url, {}, { headers: getHeaders(), timeout: 30000 });
    // Returns the fork repo data, including the new owner (the authenticated user)
    return res.data;
  } catch (err: any) {
    throw new Error(`GitHub API error forking repo: ${err.response?.data?.message || err.message}`);
  }
}

export async function createPullRequest(owner: string, repo: string, head: string, title: string, body: string) {
  try {
    const url = `${GITHUB_API}/repos/${owner}/${repo}/pulls`;
    const payload = {
      title,
      body,
      head, // Usually "username:branch"
      base: 'master' // Or main, we will just use master or try main if it fails
    };
    
    let res;
    try {
      res = await axios.post(url, payload, { headers: getHeaders(), timeout: 30000 });
    } catch (e: any) {
      if (e.response && e.response.data && e.response.data.errors && e.response.data.errors[0].message.includes('master')) {
        // Retry with main branch
        payload.base = 'main';
        res = await axios.post(url, payload, { headers: getHeaders(), timeout: 30000 });
      } else {
        throw e;
      }
    }
    
    return res.data;
  } catch (err: any) {
    throw new Error(`GitHub API error creating PR: ${err.response?.data?.message || err.message}`);
  }
}

export async function fetchRepoTree(owner: string, repo: string, branch: string = 'master') {
  try {
    const url = `${GITHUB_API}/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`;
    let res;
    try {
      res = await axios.get(url, { headers: getHeaders(), timeout: 30000 });
    } catch (e: any) {
      if (e.response?.status === 404 && branch === 'master') {
        const fallbackUrl = `${GITHUB_API}/repos/${owner}/${repo}/git/trees/main?recursive=1`;
        res = await axios.get(fallbackUrl, { headers: getHeaders(), timeout: 30000 });
      } else {
        throw e;
      }
    }
    // Filter out tree nodes (directories) and return only blobs (files)
    const files = res.data.tree.filter((node: any) => node.type === 'blob');
    return files.map((f: any) => f.path);
  } catch (err: any) {
    throw new Error(`GitHub API error fetching tree: ${err.response?.data?.message || err.message}`);
  }
}

export async function fetchFileContent(owner: string, repo: string, path: string, branch: string = 'master') {
  try {
    const url = `${GITHUB_API}/repos/${owner}/${repo}/contents/${path}?ref=${branch}`;
    let res;
    try {
      res = await axios.get(url, { headers: getHeaders(), timeout: 30000 });
    } catch (e: any) {
      if (e.response?.status === 404 && branch === 'master') {
        const fallbackUrl = `${GITHUB_API}/repos/${owner}/${repo}/contents/${path}?ref=main`;
        res = await axios.get(fallbackUrl, { headers: getHeaders(), timeout: 30000 });
      } else {
        throw e;
      }
    }
    const content = Buffer.from(res.data.content, 'base64').toString('utf-8');
    return { content, sha: res.data.sha };
  } catch (err: any) {
    throw new Error(`GitHub API error fetching file: ${err.response?.data?.message || err.message}`);
  }
}

export async function createBranch(owner: string, repo: string, newBranch: string, baseBranch: string = 'master') {
  try {
    let sha;
    try {
      const baseRes = await axios.get(`${GITHUB_API}/repos/${owner}/${repo}/git/ref/heads/${baseBranch}`, { headers: getHeaders(), timeout: 30000 });
      sha = baseRes.data.object.sha;
    } catch (e: any) {
      if (e.response?.status === 404 && baseBranch === 'master') {
        const baseRes = await axios.get(`${GITHUB_API}/repos/${owner}/${repo}/git/ref/heads/main`, { headers: getHeaders(), timeout: 30000 });
        sha = baseRes.data.object.sha;
      } else {
        throw e;
      }
    }

    const url = `${GITHUB_API}/repos/${owner}/${repo}/git/refs`;
    await axios.post(url, {
      ref: `refs/heads/${newBranch}`,
      sha: sha
    }, { headers: getHeaders(), timeout: 30000 });
  } catch (err: any) {
    if (err.response?.data?.message === 'Reference already exists') return; // Ignore if branch exists
    throw new Error(`GitHub API error creating branch: ${err.response?.data?.message || err.message}`);
  }
}

export async function commitFile(owner: string, repo: string, path: string, content: string, branch: string, message: string, fileSha?: string) {
  try {
    const url = `${GITHUB_API}/repos/${owner}/${repo}/contents/${path}`;
    const payload = {
      message,
      content: Buffer.from(content).toString('base64'),
      branch,
      ...(fileSha && { sha: fileSha })
    };
    
    await axios.put(url, payload, { headers: getHeaders(), timeout: 30000 });
  } catch (err: any) {
    throw new Error(`GitHub API error committing file: ${err.response?.data?.message || err.message}`);
  }
}
