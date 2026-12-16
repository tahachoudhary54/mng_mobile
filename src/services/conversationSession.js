export function createConversationId() {
  return `conversation-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function makeConversation(id = createConversationId()) {
  const now = new Date().toISOString();
  return {
    id,
    title: 'New conversation',
    createdAt: now,
    updatedAt: now,
    messages: [],
    isArchived: false,
  };
}

export function conversationTitle(question) {
  const title = String(question || '').replace(/\s+/g, ' ').trim();
  if (title.length <= 52) return title || 'New conversation';
  return `${title.slice(0, 51).trimEnd()}…`;
}

export function conversationSessionReducer(state, action) {
  switch (action.type) {
    case 'clear':
      return { conversations: [], activeConversationId: null };

    case 'new': {
      const nextConversation = action.conversation || makeConversation();
      const conversations = state.conversations
        .filter((conversation) => conversation.id !== nextConversation.id)
        .map((conversation) => {
          if (conversation.id !== state.activeConversationId) return conversation;
          return conversation.messages.length > 0
            ? { ...conversation, isArchived: true, updatedAt: new Date().toISOString() }
            : null;
        })
        .filter(Boolean);
      return {
        conversations: [...conversations, nextConversation],
        activeConversationId: nextConversation.id,
      };
    }

    case 'append':
      return {
        ...state,
        conversations: state.conversations.map((conversation) => {
          if (conversation.id !== action.conversationId) return conversation;
          const isFirstQuestion = action.message.sender === 'user' &&
            !conversation.messages.some((item) => item.sender === 'user');
          return {
            ...conversation,
            title: isFirstQuestion ? conversationTitle(action.message.text) : conversation.title,
            updatedAt: new Date().toISOString(),
            messages: [...conversation.messages, action.message],
          };
        }),
      };

    case 'remove-message':
      return {
        ...state,
        conversations: state.conversations.map((conversation) => (
          conversation.id === action.conversationId
            ? {
                ...conversation,
                updatedAt: new Date().toISOString(),
                messages: conversation.messages.filter((message) => message.id !== action.messageId),
              }
            : conversation
        )),
      };

    case 'archive-active':
      return {
        conversations: state.conversations
          .map((conversation) => conversation.id === state.activeConversationId
            ? { ...conversation, isArchived: true, updatedAt: new Date().toISOString() }
            : conversation)
          .filter((conversation) => conversation.messages.length > 0 || !conversation.isArchived),
        activeConversationId: null,
      };

    case 'reopen':
      return {
        conversations: state.conversations
          .filter((conversation) => !(
            conversation.id === state.activeConversationId && conversation.messages.length === 0
          ))
          .map((conversation) => {
            if (conversation.id === state.activeConversationId && conversation.messages.length > 0) {
              return { ...conversation, isArchived: true, updatedAt: new Date().toISOString() };
            }
            if (conversation.id === action.conversationId) {
              return { ...conversation, isArchived: false, updatedAt: new Date().toISOString() };
            }
            return conversation;
          }),
        activeConversationId: action.conversationId,
      };

    default:
      return state;
  }
}

export const EMPTY_CONVERSATION_STATE = {
  conversations: [],
  activeConversationId: null,
};
