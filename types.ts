
export interface GitHubFile {
  name: string;
  path: string;
  sha: string;
  size: number;
  url: string;
  html_url: string;
  git_url: string;
  download_url: string | null;
  type: 'file' | 'dir';
}

export interface RepoDetails {
  owner: string;
  repo: string;
  branch: string;
}

export interface AppState {
  token: string | null;
  repoDetails: RepoDetails | null;
  currentPath: string;
  files: GitHubFile[];
  selectedFile: GitHubFile | null;
  fileContent: string;
  isDirty: boolean;
  isLoading: boolean;
  error: string | null;
}

export enum ViewMode {
  Setup = 'setup',
  Explorer = 'explorer',
}
