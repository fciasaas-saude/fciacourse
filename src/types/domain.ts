export type BriefingStatus = "draft" | "review" | "approved" | "archived";
export type SourceType =
  | "book"
  | "article"
  | "report"
  | "video"
  | "podcast"
  | "internal_document"
  | "legislation"
  | "other";
export type RightsStatus =
  | "public_domain"
  | "creative_commons"
  | "licensed"
  | "fair_use"
  | "proprietary"
  | "pending_review";
export type ProcessingStatus =
  | "pending"
  | "extracting"
  | "generating_cards"
  | "completed"
  | "failed"
  | "needs_review";
export type ArchitectureStatus = "draft" | "review" | "approved" | "archived";
export type ModuleStatus = "draft" | "review" | "approved" | "archived";
export type ModuleVersionStatus = "draft" | "review" | "approved" | "rejected";
export type QuestionType = "multiple_choice" | "true_false" | "open_ended" | "matching";
export type QuestionDifficulty = "easy" | "medium" | "hard";
export type EnrollmentStatus = "active" | "completed" | "dropped" | "suspended";
export type LessonProgressStatus = "not_started" | "in_progress" | "completed";

export interface Briefing {
  id: string;
  organization_id: string;
  created_by: string;
  title: string;
  problem_statement: string;
  target_audience: string;
  desired_outcome: string;
  audience_level: string | null;
  requested_format: string | null;
  estimated_duration: number | null;
  communication_tone: string | null;
  restrictions: string | null;
  status: BriefingStatus;
  created_at: string;
  updated_at: string;
}

export interface CourseProject {
  id: string;
  organization_id: string;
  briefing_id: string;
  project_name: string;
  vertical: string | null;
  stage: string;
  priority: number;
  owner_id: string | null;
  budget_limit_cents: number | null;
  token_budget: number | null;
  created_at: string;
  updated_at: string;
  briefings?: { id: string; title: string; status: BriefingStatus } | null;
}

export interface KnowledgeSource {
  id: string;
  organization_id: string;
  source_type: SourceType;
  title: string;
  author: string | null;
  publisher: string | null;
  publication_year: number | null;
  language: string;
  drive_file_id: string | null;
  drive_url: string | null;
  storage_path: string | null;
  rights_status: RightsStatus;
  permission_notes: string | null;
  classification: string | null;
  processing_status: ProcessingStatus;
  page_count: number | null;
  checksum: string | null;
  created_at: string;
  updated_at: string;
}

export interface SourceKnowledgeCard {
  id: string;
  source_id: string;
  generated_by: string | null;
  model_name: string;
  thesis: string;
  teaching_goal: string;
  principles: unknown[];
  concepts: unknown[];
  method_summary: Record<string, unknown>;
  limitations: unknown[];
  fcia_direction: string | null;
  version: number;
  created_at: string;
}

export interface LearningOutcome {
  id: string;
  description: string;
  bloom_level?: string;
  assessment_method?: string;
}

export interface ArchitectureModuleOutline {
  id?: string;
  module_number?: number;
  title: string;
  description?: string;
  learning_objective?: string;
  duration_minutes?: number;
  estimated_duration_minutes?: number;
  activities?: Array<{
    type: string;
    title: string;
    description?: string;
    duration_minutes?: number;
  }>;
}

export interface FinalAssessment {
  type?: string;
  description?: string;
  passing_score?: number;
  criteria?: Array<{ name: string; weight: number; description?: string }>;
}

export interface CourseArchitecture {
  id: string;
  course_project_id: string;
  version: number;
  title: string;
  subtitle: string | null;
  promise: string;
  target_audience: string;
  learning_outcomes: LearningOutcome[];
  course_format: string;
  estimated_duration_minutes: number | null;
  final_assessment: FinalAssessment | string;
  structure_json: ArchitectureModuleOutline[] | { modules?: ArchitectureModuleOutline[] };
  status: ArchitectureStatus;
  created_at: string;
  updated_at: string;
  approved_at: string | null;
  approved_by: string | null;
  course_projects?: {
    id: string;
    organization_id: string;
    project_name: string;
  };
}

export interface TheoryBlock {
  type: "theory";
  title: string;
  content: string;
  key_points?: string[];
}

export interface ExampleBlock {
  type: "example";
  title: string;
  scenario: string;
  solution?: string;
  analysis?: string;
}

export interface ActivityBlock {
  type: "activity";
  title: string;
  instructions: string;
  expected_output?: string;
  duration_minutes?: number;
}

export interface CommonMistakeBlock {
  type: "common_mistake";
  title: string;
  mistake: string;
  correction: string;
  prevention_tip?: string;
}

export interface ChecklistBlock {
  type: "checklist";
  title: string;
  items: string[];
}

export interface QuizQuestionBlock {
  id: string;
  question: string;
  options: string[];
  correct_answer_index: number;
  explanation?: string;
}

export interface QuizBlock {
  type: "quiz";
  title: string;
  questions: QuizQuestionBlock[];
  passing_score?: number;
}

export type ContentBlock =
  | TheoryBlock
  | ExampleBlock
  | ActivityBlock
  | CommonMistakeBlock
  | ChecklistBlock
  | QuizBlock;

export interface GeneratedLessonOutline {
  lesson_number: number;
  title: string;
  duration_minutes: number;
}

export interface ModuleContent {
  introduction?: string;
  blocks?: ContentBlock[];
  summary?: string;
  additional_resources?: string[];
  lessons?: GeneratedLessonOutline[];
  sources_used?: number[];
}

export interface CourseModule {
  id: string;
  course_id: string;
  module_number: number;
  title: string;
  description: string | null;
  learning_objective: string;
  status: ModuleStatus;
  estimated_duration_minutes: number | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ModuleVersion {
  id: string;
  module_id: string;
  version: number;
  content_jsonb: ModuleContent;
  content_markdown: string | null;
  generation_metadata: Record<string, unknown>;
  quality_score: number | null;
  originality_score: number | null;
  status: ModuleVersionStatus;
  created_by: string | null;
  created_at: string;
  approved_at: string | null;
  approved_by: string | null;
}

export interface QuestionBank {
  id: string;
  organization_id: string;
  course_id: string | null;
  module_id: string | null;
  title: string;
  description: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Question {
  id: string;
  bank_id: string;
  question_type: QuestionType;
  content: string;
  options: string[];
  correct_answer: unknown;
  explanation: string | null;
  points: number;
  difficulty: QuestionDifficulty | null;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface Enrollment {
  id: string;
  user_id: string;
  course_id: string;
  organization_id: string;
  status: EnrollmentStatus;
  enrolled_at: string;
  completed_at: string | null;
  last_activity_at: string | null;
  progress_percentage: number;
  created_at: string;
  updated_at: string;
}

export interface AssessmentAttempt {
  id: string;
  enrollment_id: string;
  course_id: string;
  module_id: string | null;
  attempt_number: number;
  total_questions: number;
  correct_answers: number;
  score: number;
  passed: boolean;
  answers: Record<string, unknown>;
  started_at: string;
  submitted_at: string | null;
  graded_at: string | null;
  created_at: string;
}

export interface Certificate {
  id: string;
  enrollment_id: string;
  user_id: string;
  course_id: string;
  organization_id: string;
  verification_code: string;
  issued_at: string;
  expires_at: string | null;
  final_score: number;
  completion_date: string;
  metadata: Record<string, unknown>;
  course_architectures?: { title: string } | null;
}

export interface Voucher {
  id: string;
  code: string;
  batch_name: string;
  organization_id: string;
  course_id: string | null;
  max_uses: number;
  current_uses: number;
  is_active: boolean;
  expires_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}
