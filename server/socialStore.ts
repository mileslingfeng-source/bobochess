import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { eloToRank, type RankTierInfo } from '../src/shared/core/rankSystem';

export interface SocialUserSummary {
  id: string;
  username: string;
  displayName: string;
  avatarId: string;
  avatarColor: string;
  elo: number;
  rank: RankTierInfo;
  online: boolean;
}

export interface FriendEntryDto extends SocialUserSummary {
  unreadCount: number;
  lastMessagePreview?: string;
  lastMessageAt?: string;
}

export interface FriendRequestRecord {
  id: string;
  fromId: string;
  toId: string;
  status: 'pending' | 'accepted' | 'rejected';
  source: 'contacts' | 'post_match';
  createdAt: string;
}

export interface FriendRequestDto {
  id: string;
  fromId: string;
  toId: string;
  peer: SocialUserSummary;
  status: 'pending' | 'accepted' | 'rejected';
  source: 'contacts' | 'post_match';
  createdAt: string;
}

export interface DirectMessageRecord {
  id: string;
  pairKey: string;
  fromId: string;
  toId: string;
  text: string;
  sentAt: string;
  read: boolean;
}

export interface RoomInviteRecord {
  id: string;
  fromId: string;
  toId: string;
  roomId: string;
  roomName: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: string;
}

export interface RoomInviteDto {
  id: string;
  fromId: string;
  toId: string;
  fromUser: SocialUserSummary;
  roomId: string;
  roomName: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: string;
}

interface PersistedSocialData {
  friendships: Record<string, string[]>;
  friendRequests: FriendRequestRecord[];
  directMessages: DirectMessageRecord[];
  roomInvites: RoomInviteRecord[];
}

export interface SocialAccountLookup {
  id: string;
  username: string;
  displayName: string;
  avatarId?: string;
  avatarColor: string;
  elo: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const SOCIAL_FILE = path.join(DATA_DIR, 'social.json');
const ONLINE_WINDOW_MS = 25_000;
const INVITE_TTL_MS = 10 * 60 * 1000;

function makePairKey(a: string, b: string): string {
  return a < b ? `${a}::${b}` : `${b}::${a}`;
}

function atomicWriteJson(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

export class SocialStore {
  private friendships = new Map<string, Set<string>>();
  private friendRequests: FriendRequestRecord[] = [];
  private directMessages: DirectMessageRecord[] = [];
  private roomInvites: RoomInviteRecord[] = [];
  private onlineHeartbeats = new Map<string, number>();
  private persistPath: string | null;

  constructor(persistPath: string | null = SOCIAL_FILE) {
    this.persistPath = persistPath;
    this.load();
  }

  private load(): void {
    if (!this.persistPath) return;
    try {
      if (fs.existsSync(this.persistPath)) {
        const parsed = JSON.parse(fs.readFileSync(this.persistPath, 'utf8')) as Partial<PersistedSocialData>;
        if (parsed.friendships && typeof parsed.friendships === 'object') {
          for (const [uid, list] of Object.entries(parsed.friendships)) {
            if (Array.isArray(list)) {
              this.friendships.set(uid, new Set(list.filter((x) => typeof x === 'string' && x !== uid)));
            }
          }
        }
        if (Array.isArray(parsed.friendRequests)) {
          this.friendRequests = parsed.friendRequests.slice(-500);
        }
        if (Array.isArray(parsed.directMessages)) {
          this.directMessages = parsed.directMessages.slice(-2000);
        }
        if (Array.isArray(parsed.roomInvites)) {
          this.roomInvites = parsed.roomInvites.slice(-200);
        }
      }
    } catch {
      // Start clean on corrupt file
    }
  }

  private save(): void {
    if (!this.persistPath) return;
    try {
      const friendshipsObj: Record<string, string[]> = {};
      for (const [uid, set] of this.friendships.entries()) {
        if (set.size > 0) friendshipsObj[uid] = [...set];
      }
      const payload: PersistedSocialData = {
        friendships: friendshipsObj,
        friendRequests: this.friendRequests.slice(-500),
        directMessages: this.directMessages.slice(-2000),
        roomInvites: this.roomInvites.slice(-200),
      };
      atomicWriteJson(this.persistPath, payload);
    } catch {
      // Ignore disk errors
    }
  }

  public touchOnline(accountId: string): void {
    if (!accountId) return;
    this.onlineHeartbeats.set(accountId, Date.now());
  }

  public isOnline(accountId: string): boolean {
    const ts = this.onlineHeartbeats.get(accountId);
    return ts !== undefined && Date.now() - ts <= ONLINE_WINDOW_MS;
  }

  public areFriends(a: string, b: string): boolean {
    return this.friendships.get(a)?.has(b) ?? false;
  }

  private addFriendship(a: string, b: string): void {
    if (!a || !b || a === b) return;
    if (!this.friendships.has(a)) this.friendships.set(a, new Set());
    if (!this.friendships.has(b)) this.friendships.set(b, new Set());
    this.friendships.get(a)!.add(b);
    this.friendships.get(b)!.add(a);
  }

  public toSummary(acc: SocialAccountLookup): SocialUserSummary {
    return {
      id: acc.id,
      username: acc.username,
      displayName: acc.displayName,
      avatarId: acc.avatarId || 'av_ahri',
      avatarColor: acc.avatarColor || '#4ce6ff',
      elo: acc.elo,
      rank: eloToRank(acc.elo),
      online: this.isOnline(acc.id),
    };
  }

  public getState(
    accountId: string,
    resolveAccount: (id: string) => SocialAccountLookup | undefined,
  ): {
    friends: FriendEntryDto[];
    incomingFriendRequests: FriendRequestDto[];
    outgoingFriendRequests: FriendRequestDto[];
    incomingRoomInvites: RoomInviteDto[];
    totalUnreadDm: number;
    pendingRequestCount: number;
    pendingInviteCount: number;
  } {
    this.touchOnline(accountId);
    const now = Date.now();

    const friendIds = [...(this.friendships.get(accountId) ?? new Set<string>())];
    const friends: FriendEntryDto[] = [];
    let totalUnreadDm = 0;

    for (const fid of friendIds) {
      const acc = resolveAccount(fid);
      if (!acc) continue;
      const pk = makePairKey(accountId, fid);
      const thread = this.directMessages.filter((m) => m.pairKey === pk);
      const unreadCount = thread.filter((m) => m.toId === accountId && !m.read).length;
      const last = thread[thread.length - 1];
      totalUnreadDm += unreadCount;
      friends.push({
        ...this.toSummary(acc),
        unreadCount,
        lastMessagePreview: last?.text,
        lastMessageAt: last?.sentAt,
      });
    }

    friends.sort((a, b) => {
      if (a.unreadCount !== b.unreadCount) return b.unreadCount - a.unreadCount;
      if (a.online !== b.online) return a.online ? -1 : 1;
      return b.elo - a.elo;
    });

    const incomingFriendRequests: FriendRequestDto[] = [];
    const outgoingFriendRequests: FriendRequestDto[] = [];

    for (const req of this.friendRequests) {
      if (req.status !== 'pending') continue;
      if (req.toId === accountId) {
        const peer = resolveAccount(req.fromId);
        if (!peer) continue;
        incomingFriendRequests.push({
          ...req,
          peer: this.toSummary(peer),
        });
      } else if (req.fromId === accountId) {
        const peer = resolveAccount(req.toId);
        if (!peer) continue;
        outgoingFriendRequests.push({
          ...req,
          peer: this.toSummary(peer),
        });
      }
    }

    const incomingRoomInvites: RoomInviteDto[] = [];
    for (const inv of this.roomInvites) {
      if (inv.status !== 'pending' || inv.toId !== accountId) continue;
      const ageMs = now - new Date(inv.createdAt).getTime();
      if (ageMs > INVITE_TTL_MS) continue;
      const fromAcc = resolveAccount(inv.fromId);
      if (!fromAcc) continue;
      incomingRoomInvites.push({
        ...inv,
        fromUser: this.toSummary(fromAcc),
      });
    }

    return {
      friends,
      incomingFriendRequests: incomingFriendRequests.reverse(),
      outgoingFriendRequests: outgoingFriendRequests.reverse(),
      incomingRoomInvites: incomingRoomInvites.reverse(),
      totalUnreadDm,
      pendingRequestCount: incomingFriendRequests.length,
      pendingInviteCount: incomingRoomInvites.length,
    };
  }

  public sendFriendRequest(
    fromId: string,
    toId: string,
    source: 'contacts' | 'post_match' = 'contacts',
  ): { status: 'pending' | 'accepted' | 'already_friends'; request?: FriendRequestRecord } {
    if (!fromId || !toId) throw new Error('目标玩家不存在');
    if (fromId === toId) throw new Error('不能添加自己为好友');
    if (this.areFriends(fromId, toId)) {
      return { status: 'already_friends' };
    }

    // If the target already sent us a pending friend request, automatically accept it!
    const reverse = this.friendRequests.find(
      (r) => r.fromId === toId && r.toId === fromId && r.status === 'pending',
    );
    if (reverse) {
      reverse.status = 'accepted';
      this.addFriendship(fromId, toId);
      this.save();
      return { status: 'accepted', request: reverse };
    }

    // Avoid duplicate pending requests
    const existing = this.friendRequests.find(
      (r) => r.fromId === fromId && r.toId === toId && r.status === 'pending',
    );
    if (existing) {
      return { status: 'pending', request: existing };
    }

    const rec: FriendRequestRecord = {
      id: `freq_${crypto.randomUUID().slice(0, 10)}`,
      fromId,
      toId,
      status: 'pending',
      source,
      createdAt: new Date().toISOString(),
    };
    this.friendRequests.push(rec);
    this.save();
    return { status: 'pending', request: rec };
  }

  public respondFriendRequest(
    accountId: string,
    requestId: string,
    accept: boolean,
  ): FriendRequestRecord {
    const req = this.friendRequests.find((r) => r.id === requestId);
    if (!req) throw new Error('该好友申请不存在或已失效');
    if (req.toId !== accountId) throw new Error('无权处理他人的好友申请');
    if (req.status !== 'pending') throw new Error('该好友申请已处理');

    req.status = accept ? 'accepted' : 'rejected';
    if (accept) {
      this.addFriendship(req.fromId, req.toId);
    }
    this.save();
    return req;
  }

  public removeFriend(accountId: string, friendId: string): boolean {
    const removedA = this.friendships.get(accountId)?.delete(friendId) ?? false;
    const removedB = this.friendships.get(friendId)?.delete(accountId) ?? false;
    if (removedA || removedB) {
      this.save();
      return true;
    }
    return false;
  }

  public getDirectMessages(accountId: string, friendId: string, limit = 80): DirectMessageRecord[] {
    const pk = makePairKey(accountId, friendId);
    let dirty = false;
    const thread = this.directMessages.filter((m) => {
      if (m.pairKey !== pk) return false;
      if (m.toId === accountId && !m.read) {
        m.read = true;
        dirty = true;
      }
      return true;
    });
    if (dirty) this.save();
    return thread.slice(-Math.min(120, Math.max(10, limit)));
  }

  public sendDirectMessage(fromId: string, toId: string, text: string): DirectMessageRecord {
    if (!fromId || !toId || fromId === toId) throw new Error('无效的收件人');
    if (!this.areFriends(fromId, toId)) {
      throw new Error('请先成为好友后再发起私聊');
    }
    const clean = String(text || '')
      .replace(/[<>]/g, '')
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, 220);
    if (!clean) throw new Error('私聊消息不能为空');

    const msg: DirectMessageRecord = {
      id: `dm_${crypto.randomUUID().slice(0, 10)}`,
      pairKey: makePairKey(fromId, toId),
      fromId,
      toId,
      text: clean,
      sentAt: new Date().toISOString(),
      read: false,
    };
    this.directMessages.push(msg);
    if (this.directMessages.length > 2000) {
      this.directMessages = this.directMessages.slice(-2000);
    }
    this.save();
    return msg;
  }

  public sendRoomInvite(
    fromId: string,
    toId: string,
    roomId: string,
    roomName: string,
  ): RoomInviteRecord {
    if (!fromId || !toId || fromId === toId) throw new Error('无法邀请自己');
    const cleanRoomId = String(roomId || '').trim().slice(0, 40);
    if (!cleanRoomId) throw new Error('房间号无效，请稍后重试');
    const cleanRoomName = String(roomName || '星穹排位房').trim().slice(0, 40);

    // Replace any older pending invite from the same host to the same friend
    for (const inv of this.roomInvites) {
      if (inv.fromId === fromId && inv.toId === toId && inv.status === 'pending') {
        inv.status = 'rejected';
      }
    }

    const rec: RoomInviteRecord = {
      id: `rinv_${crypto.randomUUID().slice(0, 10)}`,
      fromId,
      toId,
      roomId: cleanRoomId,
      roomName: cleanRoomName,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    this.roomInvites.push(rec);
    if (this.roomInvites.length > 200) {
      this.roomInvites = this.roomInvites.slice(-200);
    }
    this.save();
    return rec;
  }

  public respondRoomInvite(
    accountId: string,
    inviteId: string,
    accept: boolean,
  ): RoomInviteRecord {
    const inv = this.roomInvites.find((r) => r.id === inviteId);
    if (!inv) throw new Error('该房间邀请不存在或已过期');
    if (inv.toId !== accountId) throw new Error('无权处理他人的房间邀请');
    if (inv.status !== 'pending') throw new Error('该房间邀请已处理');

    inv.status = accept ? 'accepted' : 'rejected';
    this.save();
    return inv;
  }
}
