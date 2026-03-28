export type Workspace = {
  id: string;
  name: string;
};

export type Channel = {
  id: string;
  name: string;
  workspaceId: string;
};

export type User = {
  id: string;
  name: string;
  workspaceId: string;
};

export type Message = {
  id: string;
  content: string;
  channelId: string;
  workspaceId: string;
  userId: string;
  createdAt: string;
  user?: {
    id: string;
    name: string;
  };
};