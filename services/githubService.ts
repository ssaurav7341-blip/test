
import { GitHubFile, RepoDetails } from '../types';

export class GitHubService {
  private token: string;

  constructor(token: string) {
    this.token = token;
  }

  private async fetchGitHub(url: string, options: RequestInit = {}) {
    const response = await fetch(url, {
      ...options,
      headers: {
        'Authorization': `token ${this.token}`,
        'Accept': 'application/vnd.github.v3+json',
        ...options.headers,
      },
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'GitHub API error');
    }

    return response.json();
  }

  async getRepoContent(owner: string, repo: string, path: string = '', branch: string = 'main'): Promise<GitHubFile[]> {
    const url = `https://api.github.com/repos/${owner}/${repo}/contents/${path}?ref=${branch}`;
    return this.fetchGitHub(url);
  }

  async getFileContent(owner: string, repo: string, path: string, branch: string = 'main'): Promise<{ content: string; sha: string }> {
    const url = `https://api.github.com/repos/${owner}/${repo}/contents/${path}?ref=${branch}`;
    const data = await this.fetchGitHub(url);
    // GitHub returns base64 encoded content
    const content = atob(data.content.replace(/\n/g, ''));
    return { content, sha: data.sha };
  }

  async updateFile(
    owner: string,
    repo: string,
    path: string,
    content: string,
    sha: string,
    message: string,
    branch: string = 'main'
  ): Promise<any> {
    const url = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;
    const base64Content = btoa(unescape(encodeURIComponent(content)));
    
    return this.fetchGitHub(url, {
      method: 'PUT',
      body: JSON.stringify({
        message,
        content: base64Content,
        sha,
        branch,
      }),
    });
  }

  async getBranches(owner: string, repo: string): Promise<string[]> {
    const url = `https://api.github.com/repos/${owner}/${repo}/branches`;
    const data = await this.fetchGitHub(url);
    return data.map((b: any) => b.name);
  }
}
