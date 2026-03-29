const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3000';

export async function getWorkspaces() {
  const res = await fetch(`${API_BASE_URL}/workspaces`, {
    cache: 'no-store',
  });

  if (!res.ok) throw new Error('Failed to fetch workspaces');
  return res.json();
}

export async function getChannels(workspaceId: string) {
  const res = await fetch(
    `${API_BASE_URL}/channels?workspaceId=${workspaceId}`,
    { cache: 'no-store' },
  );

  if (!res.ok) throw new Error('Failed to fetch channels');
  return res.json();
}

export async function getUsers(workspaceId: string) {
  const res = await fetch(
    `${API_BASE_URL}/users?workspaceId=${workspaceId}`,
    { cache: 'no-store' },
  );

  if (!res.ok) throw new Error('Failed to fetch users');
  return res.json();
}

export async function getMessages(workspaceId: string, channelId: string) {
  const res = await fetch(
    `${API_BASE_URL}/messages?workspaceId=${workspaceId}&channelId=${channelId}`,
    { cache: 'no-store' },
  );

  if (!res.ok) throw new Error('Failed to fetch messages');
  return res.json();
}

export async function createMessage(data: {
  content: string;
  workspaceId: string;
  channelId: string;
  userId: string;
}) {
  const res = await fetch(`${API_BASE_URL}/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });

  if (!res.ok) throw new Error('Failed to create message');
  return res.json();
}

export async function createUser(data: {
  name: string;
  workspaceId: string;
}) {
  const res = await fetch(`${API_BASE_URL}/users`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });

  if (!res.ok) throw new Error('Failed to create user');
  return res.json();
}

export async function createChannel(data: {
  name: string;
  workspaceId: string;
}) {
  const res = await fetch(`${API_BASE_URL}/channels`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });

  if (!res.ok) throw new Error('Failed to create channel');
  return res.json();
}

export async function createWorkspace(data: { name: string }) {
  const res = await fetch(`${API_BASE_URL}/workspaces`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });

  if (!res.ok) throw new Error('Failed to create workspace');
  return res.json();
}