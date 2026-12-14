import { describe, expect, it } from 'vitest';
import { SocialStore, type SocialAccountLookup } from '../server/socialStore';
import { LiveOpsStore } from '../server/liveOpsStore';

const USERS: Record<string, SocialAccountLookup> = {
  u_alice: {
    id: 'u_alice',
    username: 'alice',
    displayName: '星穹阿狸',
    avatarId: 'av_ahri',
    avatarColor: '#4ce6ff',
    elo: 1850,
  },
  u_bob: {
    id: 'u_bob',
    username: 'bob',
    displayName: '寒冰射手',
    avatarId: 'av_ashe',
    avatarColor: '#ffd866',
    elo: 2120,
  },
};

describe('SocialStore (Friends, Contacts, 1-on-1 DM & Room Invites)', () => {
  it('supports friend request -> accept -> 1-on-1 DM with unread tracking -> room invite -> remove', () => {
    const store = new SocialStore(null);
    const resolve = (id: string) => USERS[id];

    // 1. Alice sends a post-match friend request to Bob
    const reqRes = store.sendFriendRequest('u_alice', 'u_bob', 'post_match');
    expect(reqRes.status).toBe('pending');
    expect(reqRes.request?.source).toBe('post_match');

    // Bob sees the incoming request
    const bobStateBefore = store.getState('u_bob', resolve);
    expect(bobStateBefore.incomingFriendRequests).toHaveLength(1);
    expect(bobStateBefore.incomingFriendRequests[0].peer.displayName).toBe('星穹阿狸');

    // 2. Bob accepts the friend request
    store.respondFriendRequest('u_bob', reqRes.request!.id, true);
    expect(store.areFriends('u_alice', 'u_bob')).toBe(true);
    expect(store.areFriends('u_bob', 'u_alice')).toBe(true);

    // 3. Alice sends Bob a private DM -> Bob sees unreadCount === 1
    store.sendDirectMessage('u_alice', 'u_bob', '拉我进房一起排位！');
    const bobStateUnread = store.getState('u_bob', resolve);
    expect(bobStateUnread.totalUnreadDm).toBe(1);
    expect(bobStateUnread.friends[0].unreadCount).toBe(1);
    expect(bobStateUnread.friends[0].lastMessagePreview).toBe('拉我进房一起排位！');

    // Bob reads the DM thread -> unread drops to 0
    const thread = store.getDirectMessages('u_bob', 'u_alice');
    expect(thread).toHaveLength(1);
    expect(store.getState('u_bob', resolve).totalUnreadDm).toBe(0);

    // 4. Alice invites Bob to a room -> Bob receives invite & accepts
    const inv = store.sendRoomInvite('u_alice', 'u_bob', 'ROOM-9988', '星穹双排房');
    const bobInvites = store.getState('u_bob', resolve).incomingRoomInvites;
    expect(bobInvites).toHaveLength(1);
    expect(bobInvites[0].roomId).toBe('ROOM-9988');

    const acceptedInv = store.respondRoomInvite('u_bob', inv.id, true);
    expect(acceptedInv.status).toBe('accepted');
    expect(store.getState('u_bob', resolve).incomingRoomInvites).toHaveLength(0);

    // 5. Removing friend clears both sides
    expect(store.removeFriend('u_alice', 'u_bob')).toBe(true);
    expect(store.areFriends('u_alice', 'u_bob')).toBe(false);
  });

  it('supports rejecting friend requests cleanly without adding friendship', () => {
    const store = new SocialStore(null);
    const req = store.sendFriendRequest('u_alice', 'u_bob', 'contacts');
    store.respondFriendRequest('u_bob', req.request!.id, false);
    expect(store.areFriends('u_alice', 'u_bob')).toBe(false);
    expect(store.getState('u_bob', (id) => USERS[id]).incomingFriendRequests).toHaveLength(0);
  });
});

describe('LiveOpsStore Board Camera Orbit Config', () => {
  it('defaults allowBoardCameraOrbit to false and allows admin toggle', () => {
    const ops = new LiveOpsStore();
    const initial = ops.getConfig();
    expect(initial.allowBoardCameraOrbit).toBe(false);

    const enabled = ops.updateConfig({ allowBoardCameraOrbit: true });
    expect(enabled.allowBoardCameraOrbit).toBe(true);

    const restored = ops.updateConfig({ allowBoardCameraOrbit: false });
    expect(restored.allowBoardCameraOrbit).toBe(false);
  });
});
