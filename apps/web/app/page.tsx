"use client";

import { useEffect, useMemo, useState } from "react";
import { io, Socket } from "socket.io-client";
import {
  createChannel,
  createMessage,
  createUser,
  getChannels,
  getMessages,
  getUsers,
  getWorkspaces,
} from "../lib/api";
import { Channel, Message, User, Workspace } from "../lib/types";

const SOCKET_URL = "http://localhost:3000";

export default function HomePage() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newUserName, setNewUserName] = useState("");
  const [newChannelName, setNewChannelName] = useState("");
  const [creatingUser, setCreatingUser] = useState(false);
  const [creatingChannel, setCreatingChannel] = useState(false);

  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState("");
  const [selectedChannelId, setSelectedChannelId] = useState("");
  const [selectedUserId, setSelectedUserId] = useState("");
  const [content, setContent] = useState("");

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const selectedWorkspace = useMemo(
    () => workspaces.find((w) => w.id === selectedWorkspaceId),
    [workspaces, selectedWorkspaceId],
  );

  const selectedChannel = useMemo(
    () => channels.find((c) => c.id === selectedChannelId),
    [channels, selectedChannelId],
  );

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
      } catch (err) {
        setError("Failed to load workspaces");
      } finally {
        if (active) setLoading(false);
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
      return;
    }

    async function loadWorkspaceData() {
      try {
        setError("");

        const [channelData, userData] = await Promise.all([
          getChannels(selectedWorkspaceId),
          getUsers(selectedWorkspaceId),
        ]);

        setChannels(channelData);
        setUsers(userData);

        setSelectedChannelId(channelData[0]?.id ?? "");
        setSelectedUserId(userData[0]?.id ?? "");
      } catch (err) {
        setError("Failed to load workspace data");
      }
    }

    loadWorkspaceData();
  }, [selectedWorkspaceId]);

  useEffect(() => {
    if (!selectedWorkspaceId || !selectedChannelId) {
      setMessages([]);
      return;
    }

    async function loadMessages() {
      try {
        setError("");
        const messageData = await getMessages(
          selectedWorkspaceId,
          selectedChannelId,
        );
        setMessages(messageData);
      } catch (err) {
        setError("Failed to load messages");
      }
    }

    loadMessages();
  }, [selectedWorkspaceId, selectedChannelId]);

  useEffect(() => {
    if (!selectedChannelId) return;

    const socket: Socket = io(SOCKET_URL);

    socket.on("connect", () => {
      socket.emit("join-channel", { channelId: selectedChannelId });
    });

    socket.on("new-message", (message: Message) => {
      setMessages((prev) => {
        const exists = prev.some((m) => m.id === message.id);
        if (exists) return prev;
        return [...prev, message];
      });
    });

    return () => {
      socket.disconnect();
    };
  }, [selectedChannelId]);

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
    } catch (err) {
      setError("Failed to send message");
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return <div className="p-6">Loading...</div>;
  }

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900">
      <div className="mx-auto flex max-w-7xl gap-4 p-4">
        <aside className="w-80 rounded-xl border bg-white p-4 shadow-sm">
          <h1 className="mb-4 text-xl font-bold">Workspace Chat</h1>

          <div className="mb-4">
            <label className="mb-1 block text-sm font-medium">Workspace</label>
            <select
              className="w-full rounded-lg border p-2"
              value={selectedWorkspaceId}
              onChange={(e) => setSelectedWorkspaceId(e.target.value)}
            >
              {workspaces.map((workspace) => (
                <option key={workspace.id} value={workspace.id}>
                  {workspace.name}
                </option>
              ))}
            </select>
          </div>

          <div className="mb-4">
            <label className="mb-1 block text-sm font-medium">User</label>
            <select
              className="w-full rounded-lg border p-2"
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
            >
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">Channels</label>
            <div className="space-y-2">
              {channels.map((channel) => {
                const isActive = channel.id === selectedChannelId;

                return (
                  <button
                    key={channel.id}
                    onClick={() => setSelectedChannelId(channel.id)}
                    className={`w-full rounded-lg px-3 py-2 text-left text-sm ${
                      isActive
                        ? "bg-black text-white"
                        : "bg-gray-100 hover:bg-gray-200"
                    }`}
                  >
                    # {channel.name}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        <section className="flex min-h-[80vh] flex-1 flex-col rounded-xl border bg-white shadow-sm">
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
                <div key={message.id} className="rounded-lg bg-gray-100 p-3">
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
                placeholder="Type a message..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
              <button
                type="submit"
                disabled={sending || !content.trim()}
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
