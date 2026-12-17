export interface IncomingSupportFormSubmissionItem {
  answerSessionId: string;
  schoolId: number;
  schoolName: string | null;
  supporterId: number | null;
  supporterName: string | null;
  submittedByUserId: number;
  canEdit: boolean;
  incomingCallId: string | number;
  studentId: string | number;
  supportFormId: string | number;
  studentName: string | null;
  supportFormTitle: string | null;
  submittedAt: string;
}
