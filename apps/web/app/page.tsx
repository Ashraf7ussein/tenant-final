"use client";

import { useEffect, useMemo, useState } from "react";
import { io, Socket } from "socket.io-client";
import {
  createChannel,
  createMessage,
  createUser,
  createWorkspace,
  getChannels,
  getMessages,
  getUsers,
  getWorkspaces,
} from "../lib/api";
import { Channel, Message, User, Workspace } from "../lib/types";

const SOCKET_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3000";

export default function HomePage() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);

  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState("");
  const [selectedChannelId, setSelectedChannelId] = useState("");
  const [selectedUserId, setSelectedUserId] = useState("");

  const [content, setContent] = useState("");
  const [newWorkspaceName, setNewWorkspaceName] = useState("");
  const [newUserName, setNewUserName] = useState("");
  const [newChannelName, setNewChannelName] = useState("");

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [creatingWorkspace, setCreatingWorkspace] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);
  const [creatingChannel, setCreatingChannel] = useState(false);
  const [error, setError] = useState("");

  const selectedWorkspace = useMemo(
    () => workspaces.find((workspace) => workspace.id === selectedWorkspaceId),
    [workspaces, selectedWorkspaceId],
  );

  const selectedChannel = useMemo(
    () => channels.find((channel) => channel.id === selectedChannelId),
    [channels, selectedChannelId],
  );

  async function loadAllWorkspaces() {
    const workspaceData = await getWorkspaces();
    setWorkspaces(workspaceData);

    setSelectedWorkspaceId((current) =>
      workspaceData.some((workspace: Workspace) => workspace.id === current)
        ? current
        : (workspaceData[0]?.id ?? ""),
    );
  }

  async function loadWorkspaceData(workspaceId: string) {
    const [channelData, userData] = await Promise.all([
      getChannels(workspaceId),
      getUsers(workspaceId),
    ]);

    setChannels(channelData);
    setUsers(userData);

    setSelectedChannelId((current) =>
      channelData.some((channel: Channel) => channel.id === current)
        ? current
        : (channelData[0]?.id ?? ""),
    );

    setSelectedUserId((current) =>
      userData.some((user: User) => user.id === current)
        ? current
        : (userData[0]?.id ?? ""),
    );
  }

  useEffect(() => {
    let active = true;

    async function loadInitial() {
      try {
        setLoading(true);
        setError("");

        const workspaceData = await getWorkspaces();

        if (!active) return;

        setWorkspaces(workspaceData);

        if (workspaceData.length > 0) {
          setSelectedWorkspaceId(workspaceData[0].id);
        }
      } catch {
        setError("Failed to load workspaces");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadInitial();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedWorkspaceId) {
      setChannels([]);
      setUsers([]);
      setSelectedChannelId("");
      setSelectedUserId("");
      setMessages([]);
      return;
    }

    async function run() {
      try {
        setError("");
        await loadWorkspaceData(selectedWorkspaceId);
      } catch {
        setError("Failed to load workspace data");
      }
    }

    run();
  }, [selectedWorkspaceId]);

  useEffect(() => {
    if (!selectedWorkspaceId || !selectedChannelId) {
      setMessages([]);
      return;
    }

    async function loadChannelMessages() {
      try {
        setError("");
        const messageData = await getMessages(
          selectedWorkspaceId,
          selectedChannelId,
        );
        setMessages(messageData);
      } catch {
        setError("Failed to load messages");
      }
    }

    loadChannelMessages();
  }, [selectedWorkspaceId, selectedChannelId]);

  useEffect(() => {
    if (!selectedChannelId || !selectedWorkspaceId) return;

    const socket: Socket = io(SOCKET_URL);

    socket.on("connect", () => {
      socket.emit("join-channel", { channelId: selectedChannelId });
    });

    socket.on("new-message", (message: Message) => {
      if (
        message.channelId !== selectedChannelId ||
        message.workspaceId !== selectedWorkspaceId
      ) {
        return;
      }

      setMessages((prev) => {
        const exists = prev.some((item) => item.id === message.id);
        if (exists) return prev;
        return [...prev, message];
      });
    });

    return () => {
      socket.disconnect();
    };
  }, [selectedChannelId, selectedWorkspaceId]);

  async function handleCreateWorkspace(e: React.FormEvent) {
    e.preventDefault();

    if (!newWorkspaceName.trim()) return;

    try {
      setCreatingWorkspace(true);
      setError("");

      const createdWorkspace = await createWorkspace({
        name: newWorkspaceName.trim(),
      });

      await loadAllWorkspaces();
      setSelectedWorkspaceId(createdWorkspace.id);
      setNewWorkspaceName("");
    } catch {
      setError("Failed to create workspace");
    } finally {
      setCreatingWorkspace(false);
    }
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();

    if (!newUserName.trim() || !selectedWorkspaceId) return;

    try {
      setCreatingUser(true);
      setError("");

      const createdUser = await createUser({
        name: newUserName.trim(),
        workspaceId: selectedWorkspaceId,
      });

      await loadWorkspaceData(selectedWorkspaceId);
      setSelectedUserId(createdUser.id);
      setNewUserName("");
    } catch {
      setError("Failed to create user");
    } finally {
      setCreatingUser(false);
    }
  }

  async function handleCreateChannel(e: React.FormEvent) {
    e.preventDefault();

    if (!newChannelName.trim() || !selectedWorkspaceId) return;

    try {
      setCreatingChannel(true);
      setError("");

      const createdChannel = await createChannel({
        name: newChannelName.trim(),
        workspaceId: selectedWorkspaceId,
      });

      await loadWorkspaceData(selectedWorkspaceId);
      setSelectedChannelId(createdChannel.id);
      setNewChannelName("");
    } catch {
      setError("Failed to create channel");
    } finally {
      setCreatingChannel(false);
    }
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();

    if (!content.trim()) return;
    if (!selectedWorkspaceId || !selectedChannelId || !selectedUserId) return;

    try {
      setSending(true);
      setError("");

      await createMessage({
        content: content.trim(),
        workspaceId: selectedWorkspaceId,
        channelId: selectedChannelId,
        userId: selectedUserId,
      });

      setContent("");
    } catch {
      setError("Failed to send message");
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return <main className="p-6">Loading...</main>;
  }

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900">
      <div className="mx-auto flex max-w-7xl gap-4 p-4">
        <aside className="w-80 rounded-2xl border bg-white p-4 shadow-sm">
          <h1 className="mb-4 text-xl font-bold">Workspace Chat</h1>

          <div className="mb-5 rounded-xl border bg-gray-50 p-3">
            <div className="mb-2 text-sm font-semibold">Workspaces</div>

            <div className="mb-3">
              <select
                className="w-full rounded-lg border bg-white p-2"
                value={selectedWorkspaceId}
                onChange={(e) => setSelectedWorkspaceId(e.target.value)}
              >
                <option value="">Select workspace</option>
                {workspaces.map((workspace) => (
                  <option key={workspace.id} value={workspace.id}>
                    {workspace.name}
                  </option>
                ))}
              </select>
            </div>

            <form onSubmit={handleCreateWorkspace} className="space-y-2">
              <input
                className="w-full rounded-lg border bg-white p-2"
                placeholder="Add a workspace"
                value={newWorkspaceName}
                onChange={(e) => setNewWorkspaceName(e.target.value)}
              />
              <button
                type="submit"
                disabled={creatingWorkspace || !newWorkspaceName.trim()}
                className="w-full rounded-lg bg-black px-3 py-2 text-sm text-white disabled:opacity-50"
              >
                {creatingWorkspace ? "Adding..." : "Add workspace"}
              </button>
            </form>
          </div>

          <div className="mb-5 rounded-xl border bg-gray-50 p-3">
            <div className="mb-2 text-sm font-semibold">Users</div>

            <div className="mb-3">
              <select
                className="w-full rounded-lg border bg-white p-2"
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
              >
                <option value="">Select user</option>
                {users.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name}
                  </option>
                ))}
              </select>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-2">
              <input
                className="w-full rounded-lg border bg-white p-2"
                placeholder="Add a user"
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
              />
              <button
                type="submit"
                disabled={
                  creatingUser || !newUserName.trim() || !selectedWorkspaceId
                }
                className="w-full rounded-lg bg-black px-3 py-2 text-sm text-white disabled:opacity-50"
              >
                {creatingUser ? "Adding..." : "Add user"}
              </button>
            </form>
          </div>

          <div className="rounded-xl border bg-gray-50 p-3">
            <div className="mb-2 text-sm font-semibold">Channels</div>

            <div className="mb-3 space-y-2">
              {channels.length === 0 ? (
                <p className="text-sm text-gray-500">No channels yet.</p>
              ) : (
                channels.map((channel) => {
                  const isActive = channel.id === selectedChannelId;

                  return (
                    <button
                      key={channel.id}
                      onClick={() => setSelectedChannelId(channel.id)}
                      className={`w-full rounded-lg px-3 py-2 text-left text-sm ${
                        isActive
                          ? "bg-black text-white"
                          : "bg-white hover:bg-gray-100"
                      }`}
                    >
                      # {channel.name}
                    </button>
                  );
                })
              )}
            </div>

            <form onSubmit={handleCreateChannel} className="space-y-2">
              <input
                className="w-full rounded-lg border bg-white p-2"
                placeholder="Add a channel"
                value={newChannelName}
                onChange={(e) => setNewChannelName(e.target.value)}
              />
              <button
                type="submit"
                disabled={
                  creatingChannel ||
                  !newChannelName.trim() ||
                  !selectedWorkspaceId
                }
                className="w-full rounded-lg bg-black px-3 py-2 text-sm text-white disabled:opacity-50"
              >
                {creatingChannel ? "Adding..." : "Add channel"}
              </button>
            </form>
          </div>
        </aside>

        <section className="flex min-h-[80vh] flex-1 flex-col rounded-2xl border bg-white shadow-sm">
          <div className="border-b p-4">
            <h2 className="text-lg font-semibold">
              {selectedWorkspace?.name ?? "No workspace"}
            </h2>
            <p className="text-sm text-gray-500">
              {selectedChannel
                ? `# ${selectedChannel.name}`
                : "No channel selected"}
            </p>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.length === 0 ? (
              <p className="text-sm text-gray-500">No messages yet.</p>
            ) : (
              messages.map((message) => (
                <div key={message.id} className="rounded-xl bg-gray-100 p-3">
                  <div className="mb-1 text-sm font-semibold">
                    {message.user?.name ?? "Unknown user"}
                  </div>
                  <div className="text-sm">{message.content}</div>
                  <div className="mt-1 text-xs text-gray-500">
                    {new Date(message.createdAt).toLocaleString()}
                  </div>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSendMessage} className="border-t p-4">
            <div className="flex gap-2">
              <input
                className="flex-1 rounded-lg border p-3"
                placeholder={
                  selectedUserId
                    ? "Type a message..."
                    : "Select or create a user first"
                }
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
              <button
                type="submit"
                disabled={
                  sending ||
                  !content.trim() ||
                  !selectedWorkspaceId ||
                  !selectedChannelId ||
                  !selectedUserId
                }
                className="rounded-lg bg-black px-4 py-3 text-white disabled:opacity-50"
              >
                {sending ? "Sending..." : "Send"}
              </button>
            </div>

            {error ? (
              <p className="mt-2 text-sm text-red-600">{error}</p>
            ) : null}
          </form>
        </section>
      </div>
    </main>
  );
}
