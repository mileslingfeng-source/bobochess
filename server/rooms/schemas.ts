import { ArraySchema, defineTypes, MapSchema, Schema } from '@colyseus/schema';

export class ChatMessageSchema extends Schema {
  id = '';
  author = '';
  text = '';
  timestamp = 0;
}
defineTypes(ChatMessageSchema, {
  id: 'string',
  author: 'string',
  text: 'string',
  timestamp: 'number',
});

export class LobbyRoomState extends Schema {
  messages = new ArraySchema<ChatMessageSchema>();
  onlineCount = 0;
}
defineTypes(LobbyRoomState, {
  messages: [ChatMessageSchema],
  onlineCount: 'number',
});

export class PrepMemberSchema extends Schema {
  id = '';
  accountId = '';
  name = '';
  isBot = false;
  botDifficulty = 'novice';
  ready = false;
  elo = 1200;
  avatarId = 'av_ahri';
  avatarColor = '#4ce6ff';
}
defineTypes(PrepMemberSchema, {
  id: 'string',
  accountId: 'string',
  name: 'string',
  isBot: 'boolean',
  botDifficulty: 'string',
  ready: 'boolean',
  elo: 'number',
  avatarId: 'string',
  avatarColor: 'string',
});

export class PrepRoomState extends Schema {
  roomName = '金卜卜8人排位房';
  ownerId = '';
  mode = 'ranked'; // 'ranked' | 'normal'
  started = false;
  matchmakingTicketId = '';
  gameRoomId = '';
  members = new MapSchema<PrepMemberSchema>();
}
defineTypes(PrepRoomState, {
  roomName: 'string',
  ownerId: 'string',
  mode: 'string',
  started: 'boolean',
  matchmakingTicketId: 'string',
  gameRoomId: 'string',
  members: { map: PrepMemberSchema },
});

export class MatchPlayerSchema extends Schema {
  id = '';
  name = '';
  isBot = false;
  hp = 100;
  level = 3;
  gold = 14;
  streak = 0;
  alive = true;
  placement = 1;
  elo = 1200;
  boardJson = '[]';
}
defineTypes(MatchPlayerSchema, {
  id: 'string',
  name: 'string',
  isBot: 'boolean',
  hp: 'number',
  level: 'number',
  gold: 'number',
  streak: 'number',
  alive: 'boolean',
  placement: 'number',
  elo: 'number',
  boardJson: 'string',
});

export class GameRoomState extends Schema {
  mode = 'ranked';
  roundIndex = 0;
  phase = 'prep'; // 'carousel' | 'prep' | 'combat' | 'ended'
  timerSeconds = 25;
  players = new MapSchema<MatchPlayerSchema>();
}
defineTypes(GameRoomState, {
  mode: 'string',
  roundIndex: 'number',
  phase: 'string',
  timerSeconds: 'number',
  players: { map: MatchPlayerSchema },
});

export class AfterGameEntrySchema extends Schema {
  id = '';
  name = '';
  placement = 1;
  eloBefore = 1200;
  eloAfter = 1200;
  eloDelta = 0;
}
defineTypes(AfterGameEntrySchema, {
  id: 'string',
  name: 'string',
  placement: 'number',
  eloBefore: 'number',
  eloAfter: 'number',
  eloDelta: 'number',
});

export class AfterGameState extends Schema {
  standings = new ArraySchema<AfterGameEntrySchema>();
}
defineTypes(AfterGameState, {
  standings: [AfterGameEntrySchema],
});
