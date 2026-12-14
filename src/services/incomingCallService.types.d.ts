export interface IncomingSupportFormSubmissionItem {
  answerSessionId: number;
  incomingCallId: number;
  studentId: number;
  supportFormId: number;
  studentName: string | null;
  supportFormTitle: string | null;
  submittedAt: string;
}
