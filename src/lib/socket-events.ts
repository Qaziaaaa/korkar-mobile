export const SOCKET_EVENTS = {
  jobNew: "job:new",
  jobOffer: "job:offer",
  jobOfferAccepted: "job:offer:accepted",
  jobOfferRejected: "job:offer:rejected",
  jobOfferDeclined: "job:offer:declined",
  offerExpired: "offer:expired",
  jobClosed: "job:closed",
  jobStatusChanged: "job:status:changed",
  jobCancelled: "job:cancelled",
  jobCompleted: "job:completed",
  visitArrived: "visit:arrived",
  visitOtpVerified: "visit:otp:verified",
  repairProposed: "repair:proposed",
  repairApproved: "repair:approved",
  repairRejected: "repair:rejected",
  repairUpdated: "repair:updated",
  negotiationUpdated: "negotiation:updated",
  offerCounter: "offer:counter",
  locationUpdate: "location:update",
  locationTrackStart: "location:track:start",
  locationTrackStop: "location:track:stop",
  chatMessage: "chat:message",
  chatRead: "chat:read",
  conversationUpdated: "conversation:updated",
  notification: "notification:new",
  notificationNew: "notification:new",
  negotiationOffer: "negotiation:offer",
  negotiationAccepted: "negotiation:accepted",
  walletBalanceUpdated: "wallet:balanceUpdated",
  walletEarningsRecorded: "wallet:earnings:recorded",
  walletCommissionHeld: "wallet:commission:held",
  walletCommissionDeducted: "wallet:commission:deducted",
} as const;

export const SOCKET_ROOMS = {
  user: (userId: string) => `user:${userId}`,
  job: (jobId: string) => `job:${jobId}`,
} as const;

export const CHAT_EVENT = {
  join: "chat:join",
  leave: "chat:leave",
  send: "chat:send",
  receive: "chat:message",
  read: "chat:read",
  typing: "chat:typing",
  stopTyping: "chat:stopTyping",
} as const;

export const NOTIFICATION_EVENT = {
  receive: "notification:new",
} as const;

