import type { DiagramDocument, FlowEdge, FlowNode, FlowSection, NodeKind, PortSide } from './types';
import { getDefaultNodeDimensions } from './graph-ops';

interface SectionNodeSpec {
  id: string;
  title: string;
  subtitle?: string;
  notes?: string;
  kind?: NodeKind;
  col: number;
  row: number;
}

interface SectionEdgeSpec {
  source: string;
  target: string;
  label?: string;
  dashed?: boolean;
  sourceSide?: PortSide;
  targetSide?: PortSide;
}

interface SectionBlueprint {
  id: string;
  title: string;
  subtitle: string;
  nodes: SectionNodeSpec[];
  edges: SectionEdgeSpec[];
}

const COL_STEP = 252;
const ROW_STEP = 92;
const SECTION_PAD_X = 36;
const SECTION_PAD_TOP = 70;
const SECTION_PAD_BOTTOM = 36;
const SECTION_GAP_X = 120;
const TIER_GAP_Y = 140;

const TIERS: SectionBlueprint[][] = [
  // =========================================================================
  // TIER 1: MASTER APPLICATION FLOW & AUTHENTICATION / ONBOARDING
  // =========================================================================
  [
    {
      id: 'sec-master',
      title: '01. Master Application Flow',
      subtitle: 'Top-level role-based architecture (RBAC) & 4 consistent navigation tabs',
      nodes: [
        {
          id: 'm-app',
          title: 'Taurus App',
          kind: 'entry',
          col: 2,
          row: 0,
          notes:
            'Role-based workforce management & employee self-service app for Blue-Collar Employees, White-Collar Employees, Field Supervisors, Office Managers, HR/Admin, and Accounts. Retains 4 consistent bottom tabs: Home, Me, My Team, Help.',
        },
        { id: 'm-splash', title: 'Splash Screen', kind: 'screen', col: 2, row: 1 },
        { id: 'm-auth', title: 'Authenticated?', kind: 'decision', col: 2, row: 2 },
        { id: 'm-login', title: 'Login / Onboarding', kind: 'screen', col: 0, row: 3 },
        {
          id: 'm-role',
          title: 'Role & Permission Check',
          kind: 'decision',
          col: 3,
          row: 3,
          notes:
            'Dynamically adjusts navigation, actions, and approval workflows based on role, permissions, employment type, and company policies. Enforced on backend.',
        },
        { id: 'm-emp-role', title: 'Employee', kind: 'action', col: 1, row: 4 },
        { id: 'm-mgr-role', title: 'Manager', kind: 'action', col: 4, row: 4 },
        { id: 'm-emp-home', title: 'Employee Home', kind: 'entry', col: 1, row: 5 },
        { id: 'm-mgr-home', title: 'Manager Home', kind: 'entry', col: 4, row: 5 },
        { id: 'm-emp-me', title: 'Me', kind: 'screen', col: 0, row: 6 },
        { id: 'm-emp-team', title: 'My Team', kind: 'screen', col: 1, row: 6 },
        { id: 'm-emp-help', title: 'Help', kind: 'screen', col: 2, row: 6 },
        { id: 'm-emp-notif', title: 'Notifications', kind: 'action', col: 0, row: 7 },
        { id: 'm-emp-qa', title: 'Quick Actions', kind: 'action', col: 1, row: 7 },
        { id: 'm-mgr-overview', title: 'Team Overview', kind: 'screen', col: 3, row: 6 },
        { id: 'm-mgr-approvals', title: 'Approvals', kind: 'screen', col: 4, row: 6 },
        { id: 'm-mgr-workforce', title: 'Workforce Management', kind: 'screen', col: 5, row: 6 },
        { id: 'm-mgr-me', title: 'Me (Manager)', kind: 'action', col: 3, row: 7 },
        { id: 'm-mgr-team', title: 'My Team (Manager)', kind: 'action', col: 4, row: 7 },
        { id: 'm-mgr-help', title: 'Help (Manager)', kind: 'action', col: 5, row: 7 },
      ],
      edges: [
        { source: 'm-app', target: 'm-splash' },
        { source: 'm-splash', target: 'm-auth' },
        { source: 'm-auth', target: 'm-login', label: 'No' },
        { source: 'm-auth', target: 'm-role', label: 'Yes' },
        { source: 'm-login', target: 'm-role' },
        { source: 'm-role', target: 'm-emp-role' },
        { source: 'm-role', target: 'm-mgr-role' },
        { source: 'm-emp-role', target: 'm-emp-home' },
        { source: 'm-mgr-role', target: 'm-mgr-home' },
        { source: 'm-emp-home', target: 'm-emp-me' },
        { source: 'm-emp-home', target: 'm-emp-team' },
        { source: 'm-emp-home', target: 'm-emp-help' },
        { source: 'm-emp-home', target: 'm-emp-notif' },
        { source: 'm-emp-home', target: 'm-emp-qa' },
        { source: 'm-mgr-home', target: 'm-mgr-overview' },
        { source: 'm-mgr-home', target: 'm-mgr-approvals' },
        { source: 'm-mgr-home', target: 'm-mgr-workforce' },
        { source: 'm-mgr-home', target: 'm-mgr-me' },
        { source: 'm-mgr-home', target: 'm-mgr-team' },
        { source: 'm-mgr-home', target: 'm-mgr-help' },
      ],
    },
    {
      id: 'sec-auth',
      title: '02. Authentication & Onboarding',
      subtitle: 'Common sign-in, OTP recovery, multi-org, multilingual & permission flow (10 screens)',
      nodes: [
        { id: 'a-splash', title: 'Splash Screen', kind: 'entry', col: 1, row: 0 },
        { id: 'a-first', title: 'First Time User?', kind: 'decision', col: 1, row: 1 },
        { id: 'a-welcome', title: 'Welcome Screen', kind: 'screen', col: 0, row: 2 },
        { id: 'a-login', title: 'Login', kind: 'screen', col: 2, row: 2 },
        { id: 'a-id', title: 'Mobile / Email / Emp ID', kind: 'action', col: 2, row: 3 },
        { id: 'a-otp', title: 'Password / OTP Verify', kind: 'screen', col: 2, row: 4 },
        { id: 'a-forgot', title: 'Forgot Password', kind: 'screen', col: 0, row: 4 },
        { id: 'a-reset', title: 'Reset Password', kind: 'screen', col: 0, row: 3 },
        { id: 'a-multi', title: 'Multiple Organizations?', kind: 'decision', col: 2, row: 5 },
        { id: 'a-org', title: 'Select Organization', kind: 'screen', col: 0, row: 6 },
        {
          id: 'a-verify',
          title: 'Account Verification',
          kind: 'screen',
          col: 2,
          row: 6,
          notes: 'Checks account active state. Suspended or exited employees route to Account Inactive.',
        },
        { id: 'a-inactive', title: 'Account Inactive', kind: 'action', col: 4, row: 6 },
        { id: 'a-lang', title: 'Language Selection', kind: 'screen', col: 0, row: 7 },
        { id: 'a-profile', title: 'Profile Setup', kind: 'screen', col: 1, row: 7 },
        {
          id: 'a-perms',
          title: 'Required Permissions',
          kind: 'screen',
          col: 2,
          row: 7,
          notes: 'Camera, Location / Geofence, Push Notifications.',
        },
        { id: 'a-home', title: 'Role-Based Home', kind: 'entry', col: 3, row: 7 },
      ],
      edges: [
        { source: 'a-splash', target: 'a-first' },
        { source: 'a-first', target: 'a-welcome', label: 'Yes' },
        { source: 'a-first', target: 'a-login', label: 'No' },
        { source: 'a-welcome', target: 'a-login' },
        { source: 'a-login', target: 'a-id' },
        { source: 'a-id', target: 'a-otp' },
        { source: 'a-otp', target: 'a-forgot', label: 'Forgot' },
        { source: 'a-forgot', target: 'a-reset' },
        { source: 'a-reset', target: 'a-login' },
        { source: 'a-otp', target: 'a-multi' },
        { source: 'a-multi', target: 'a-org', label: 'Yes' },
        { source: 'a-multi', target: 'a-verify', label: 'No' },
        { source: 'a-org', target: 'a-verify' },
        { source: 'a-verify', target: 'a-inactive', label: 'Suspended', dashed: true },
        { source: 'a-verify', target: 'a-lang' },
        { source: 'a-lang', target: 'a-profile' },
        { source: 'a-profile', target: 'a-perms' },
        { source: 'a-perms', target: 'a-home' },
      ],
    },
  ],

  // =========================================================================
  // TIER 2: ROLE-SPECIFIC FLOWS (BLUE-COLLAR, WHITE-COLLAR, MANAGER, SUPERVISOR/OFFICE)
  // =========================================================================
  [
    {
      id: 'sec-blue-collar',
      title: '03. Blue-Collar Employee Flow',
      subtitle: 'Fast interactions, prominent shift & clock-in actions, tasks, overtime & safety',
      nodes: [
        {
          id: 'bc-home',
          title: 'Blue-Collar Home',
          kind: 'entry',
          col: 2,
          row: 0,
          notes:
            'Priorities: Current attendance status, Assigned site (e.g. Site A · Morning), Shift timings (9 AM - 6 PM), Clock-in/out, Break duration, Assigned tasks, Overtime hours, Supervisor announcements, Emergency assistance.',
        },
        { id: 'bc-att', title: 'Attendance', kind: 'screen', col: 0, row: 1 },
        { id: 'bc-shifts', title: 'My Shifts', kind: 'screen', col: 1, row: 1 },
        { id: 'bc-tasks', title: 'My Tasks', kind: 'screen', col: 2, row: 1 },
        { id: 'bc-qa', title: 'Quick Actions', kind: 'screen', col: 3, row: 1 },
        { id: 'bc-me', title: 'Me', kind: 'screen', col: 4, row: 1 },
        { id: 'bc-team', title: 'My Team', kind: 'action', col: 5, row: 1 },
        { id: 'bc-help', title: 'Help', kind: 'action', col: 5, row: 2 },

        { id: 'bc-clock', title: 'Clock In / Out', kind: 'action', col: 0, row: 2 },
        { id: 'bc-break', title: 'Break Management', kind: 'action', col: 0, row: 3 },
        { id: 'bc-att-hist', title: 'Attendance History', kind: 'action', col: 0, row: 4 },
        { id: 'bc-att-corr', title: 'Attendance Correction', kind: 'action', col: 0, row: 5 },

        { id: 'bc-shift-det', title: 'Shift Details', kind: 'action', col: 1, row: 2 },
        { id: 'bc-shift-cal', title: 'Shift Calendar', kind: 'action', col: 1, row: 3 },
        { id: 'bc-shift-req', title: 'Shift Change Request', kind: 'action', col: 1, row: 4 },

        { id: 'bc-task-asgn', title: 'Assigned Tasks', kind: 'action', col: 2, row: 2 },
        { id: 'bc-task-det', title: 'Task Details', kind: 'action', col: 2, row: 3 },
        { id: 'bc-task-sub', title: 'Submit Completion', kind: 'action', col: 2, row: 4 },

        { id: 'bc-qa-leave', title: 'Apply Leave', kind: 'action', col: 3, row: 2 },
        { id: 'bc-qa-ot', title: 'Overtime Request', kind: 'action', col: 3, row: 3 },
        { id: 'bc-qa-delay', title: 'Report Delay', kind: 'action', col: 3, row: 4 },
        { id: 'bc-qa-inc', title: 'Report Incident', kind: 'action', col: 3, row: 5 },

        { id: 'bc-me-wages', title: 'Salary & Wages', kind: 'action', col: 4, row: 2 },
        { id: 'bc-me-reqs', title: 'My Requests', kind: 'action', col: 4, row: 3 },
        { id: 'bc-me-docs', title: 'Documents', kind: 'action', col: 4, row: 4 },
        { id: 'bc-me-prof', title: 'Profile & Settings', kind: 'action', col: 4, row: 5 },
      ],
      edges: [
        { source: 'bc-home', target: 'bc-att' },
        { source: 'bc-home', target: 'bc-shifts' },
        { source: 'bc-home', target: 'bc-tasks' },
        { source: 'bc-home', target: 'bc-qa' },
        { source: 'bc-home', target: 'bc-me' },
        { source: 'bc-home', target: 'bc-team' },
        { source: 'bc-home', target: 'bc-help' },
        { source: 'bc-att', target: 'bc-clock' },
        { source: 'bc-clock', target: 'bc-break' },
        { source: 'bc-break', target: 'bc-att-hist' },
        { source: 'bc-att-hist', target: 'bc-att-corr' },
        { source: 'bc-shifts', target: 'bc-shift-det' },
        { source: 'bc-shift-det', target: 'bc-shift-cal' },
        { source: 'bc-shift-cal', target: 'bc-shift-req' },
        { source: 'bc-tasks', target: 'bc-task-asgn' },
        { source: 'bc-task-asgn', target: 'bc-task-det' },
        { source: 'bc-task-det', target: 'bc-task-sub' },
        { source: 'bc-qa', target: 'bc-qa-leave' },
        { source: 'bc-qa-leave', target: 'bc-qa-ot' },
        { source: 'bc-qa-ot', target: 'bc-qa-delay' },
        { source: 'bc-qa-delay', target: 'bc-qa-inc' },
        { source: 'bc-me', target: 'bc-me-wages' },
        { source: 'bc-me-wages', target: 'bc-me-reqs' },
        { source: 'bc-me-reqs', target: 'bc-me-docs' },
        { source: 'bc-me-docs', target: 'bc-me-prof' },
      ],
    },
    {
      id: 'sec-white-collar',
      title: '04. White-Collar Employee Flow',
      subtitle: 'Weekly attendance overview, conditional Remote Clock-In & Friday Timesheet',
      nodes: [
        {
          id: 'wc-home',
          title: 'White-Collar Home',
          kind: 'entry',
          col: 2,
          row: 0,
          notes:
            'Priorities: Weekly attendance overview (M-F), Current status, Office/Remote workplace, Conditional Remote Clock-In (when WFH approved), Conditional Fill Timesheet (on Friday — both can appear simultaneously), Quick actions, Holidays, Pending requests, Announcements.',
        },
        { id: 'wc-att', title: 'Attendance Overview', kind: 'screen', col: 0, row: 1 },
        { id: 'wc-qa', title: 'Quick Actions', kind: 'screen', col: 1, row: 1 },
        { id: 'wc-me', title: 'Me', kind: 'screen', col: 2, row: 1 },
        { id: 'wc-team', title: 'My Team', kind: 'screen', col: 4, row: 1 },
        { id: 'wc-help', title: 'Help', kind: 'action', col: 4, row: 5 },

        { id: 'wc-office-clk', title: 'Office Clock In / Out', kind: 'action', col: 0, row: 2 },
        { id: 'wc-rem-clk', title: 'Remote Clock In / Out', kind: 'action', col: 0, row: 3 },
        { id: 'wc-att-cal', title: 'Attendance Calendar', kind: 'action', col: 0, row: 4 },
        { id: 'wc-att-det', title: 'Attendance Details', kind: 'action', col: 0, row: 5 },

        { id: 'wc-qa-leave', title: 'Apply Leave', kind: 'action', col: 1, row: 2 },
        { id: 'wc-qa-wfh', title: 'Request WFH', kind: 'action', col: 1, row: 3 },
        { id: 'wc-qa-ts', title: 'Fill Timesheet', kind: 'action', col: 1, row: 4 },
        { id: 'wc-qa-delay', title: 'Report Delay', kind: 'action', col: 1, row: 5 },
        { id: 'wc-qa-corr', title: 'Request Correction', kind: 'action', col: 1, row: 6 },
        { id: 'wc-qa-note', title: 'Add Note', kind: 'action', col: 1, row: 7 },

        { id: 'wc-me-att', title: 'My Attendance', kind: 'action', col: 2, row: 2 },
        { id: 'wc-me-leave', title: 'Leave Management', kind: 'action', col: 2, row: 3 },
        { id: 'wc-me-ts', title: 'Timesheets', kind: 'action', col: 2, row: 4 },
        { id: 'wc-me-pay', title: 'Payroll', kind: 'action', col: 2, row: 5 },
        { id: 'wc-me-reimb', title: 'Reimbursements', kind: 'action', col: 3, row: 2 },
        { id: 'wc-me-reqs', title: 'My Requests', kind: 'action', col: 3, row: 3 },
        { id: 'wc-me-docs', title: 'Documents', kind: 'action', col: 3, row: 4 },
        { id: 'wc-me-perf', title: 'Performance', kind: 'action', col: 3, row: 5 },
        { id: 'wc-me-prof', title: 'Profile & Settings', kind: 'action', col: 3, row: 6 },

        { id: 'wc-team-dir', title: 'Team Directory', kind: 'action', col: 4, row: 2 },
        { id: 'wc-team-cal', title: 'Team Calendar', kind: 'action', col: 4, row: 3 },
        { id: 'wc-team-mgr', title: 'Reporting Manager', kind: 'action', col: 4, row: 4 },
      ],
      edges: [
        { source: 'wc-home', target: 'wc-att' },
        { source: 'wc-home', target: 'wc-qa' },
        { source: 'wc-home', target: 'wc-me' },
        { source: 'wc-home', target: 'wc-team' },
        { source: 'wc-home', target: 'wc-help' },
        { source: 'wc-att', target: 'wc-office-clk' },
        { source: 'wc-office-clk', target: 'wc-rem-clk' },
        { source: 'wc-rem-clk', target: 'wc-att-cal' },
        { source: 'wc-att-cal', target: 'wc-att-det' },
        { source: 'wc-qa', target: 'wc-qa-leave' },
        { source: 'wc-qa-leave', target: 'wc-qa-wfh' },
        { source: 'wc-qa-wfh', target: 'wc-qa-ts' },
        { source: 'wc-qa-ts', target: 'wc-qa-delay' },
        { source: 'wc-qa-delay', target: 'wc-qa-corr' },
        { source: 'wc-qa-corr', target: 'wc-qa-note' },
        { source: 'wc-me', target: 'wc-me-att' },
        { source: 'wc-me-att', target: 'wc-me-leave' },
        { source: 'wc-me-leave', target: 'wc-me-ts' },
        { source: 'wc-me-ts', target: 'wc-me-pay' },
        { source: 'wc-me', target: 'wc-me-reimb' },
        { source: 'wc-me-reimb', target: 'wc-me-reqs' },
        { source: 'wc-me-reqs', target: 'wc-me-docs' },
        { source: 'wc-me-docs', target: 'wc-me-perf' },
        { source: 'wc-me-perf', target: 'wc-me-prof' },
        { source: 'wc-team', target: 'wc-team-dir' },
        { source: 'wc-team-dir', target: 'wc-team-cal' },
        { source: 'wc-team-cal', target: 'wc-team-mgr' },
      ],
    },
    {
      id: 'sec-manager',
      title: '05. Manager Application Flow',
      subtitle: 'Retains employee self-service plus Team Overview, Approval Inbox & Workforce Management',
      nodes: [
        {
          id: 'mg-home',
          title: 'Manager Home',
          kind: 'entry',
          col: 2,
          row: 0,
          notes:
            'Dashboard tracks Total Employees, Present Today, On Leave, Working Remotely, Absent, Pending Approvals (Leave, WFH, Attendance Corrections, Timesheets, Overtime) and Attention Required alerts.',
        },
        { id: 'mg-pers', title: 'Personal Overview', kind: 'screen', col: 0, row: 1 },
        { id: 'mg-team-ov', title: 'Team Overview', kind: 'screen', col: 1, row: 1 },
        { id: 'mg-approvals', title: 'Pending Approvals', kind: 'screen', col: 2, row: 1 },
        { id: 'mg-myteam', title: 'My Team', kind: 'screen', col: 3, row: 1 },
        { id: 'mg-me', title: 'Me & Help', kind: 'action', col: 5, row: 1 },

        { id: 'mg-ess', title: 'Employee Self-Service', kind: 'action', col: 0, row: 2 },
        { id: 'mg-t-att', title: 'Team Attendance', kind: 'action', col: 1, row: 2 },
        { id: 'mg-t-avail', title: 'Workforce Availability', kind: 'action', col: 1, row: 3 },
        { id: 'mg-t-alerts', title: 'Team Alerts', kind: 'action', col: 1, row: 4 },

        { id: 'mg-inbox', title: 'Approval Inbox', kind: 'screen', col: 2, row: 2 },
        { id: 'mg-req-det', title: 'Request Details', kind: 'screen', col: 2, row: 3 },
        { id: 'mg-req-act', title: 'Approve / Reject / Return', kind: 'action', col: 2, row: 4 },

        { id: 'mg-dir', title: 'Team Directory', kind: 'screen', col: 3, row: 2 },
        { id: 'mg-emp-det', title: 'Employee Details', kind: 'screen', col: 3, row: 3 },
        {
          id: 'mg-emp-subs',
          title: 'Attendance · Leave · TS · Info',
          kind: 'action',
          col: 3,
          row: 4,
        },
        { id: 'mg-m-att', title: 'Attendance Management', kind: 'action', col: 4, row: 2 },
        { id: 'mg-m-lw', title: 'Leave & WFH', kind: 'action', col: 4, row: 3 },
        { id: 'mg-m-shift', title: 'Shift Management', kind: 'action', col: 4, row: 4 },
        { id: 'mg-m-ts', title: 'Timesheet Management', kind: 'action', col: 5, row: 2 },
        { id: 'mg-m-ot', title: 'Overtime & Tasks', kind: 'action', col: 5, row: 3 },
        { id: 'mg-m-rep', title: 'Team Reports', kind: 'action', col: 5, row: 4 },
      ],
      edges: [
        { source: 'mg-home', target: 'mg-pers' },
        { source: 'mg-home', target: 'mg-team-ov' },
        { source: 'mg-home', target: 'mg-approvals' },
        { source: 'mg-home', target: 'mg-myteam' },
        { source: 'mg-home', target: 'mg-me' },
        { source: 'mg-pers', target: 'mg-ess' },
        { source: 'mg-team-ov', target: 'mg-t-att' },
        { source: 'mg-t-att', target: 'mg-t-avail' },
        { source: 'mg-t-avail', target: 'mg-t-alerts' },
        { source: 'mg-approvals', target: 'mg-inbox' },
        { source: 'mg-inbox', target: 'mg-req-det' },
        { source: 'mg-req-det', target: 'mg-req-act' },
        { source: 'mg-myteam', target: 'mg-dir' },
        { source: 'mg-dir', target: 'mg-emp-det' },
        { source: 'mg-emp-det', target: 'mg-emp-subs' },
        { source: 'mg-myteam', target: 'mg-m-att' },
        { source: 'mg-m-att', target: 'mg-m-lw' },
        { source: 'mg-m-lw', target: 'mg-m-shift' },
        { source: 'mg-myteam', target: 'mg-m-ts' },
        { source: 'mg-m-ts', target: 'mg-m-ot' },
        { source: 'mg-m-ot', target: 'mg-m-rep' },
      ],
    },
    {
      id: 'sec-mgr-roles',
      title: '06. Field Supervisor vs Office Manager',
      subtitle: 'Operational split across site deployment and office approvals with shared core',
      nodes: [
        { id: 'mr-root', title: 'Manager Role Split', kind: 'entry', col: 1, row: 0 },
        { id: 'mr-field', title: 'Field Supervisor', kind: 'screen', col: 0, row: 1 },
        { id: 'mr-office', title: 'Office Manager', kind: 'screen', col: 2, row: 1 },
        { id: 'mr-common', title: 'Common Management', kind: 'screen', col: 1, row: 2 },

        { id: 'mr-f1', title: 'Site Overview & Roster', kind: 'action', col: 0, row: 2 },
        { id: 'mr-f2', title: 'Worker Deployment', kind: 'action', col: 0, row: 3 },
        { id: 'mr-f3', title: 'Bulk Attendance', kind: 'action', col: 0, row: 4 },
        { id: 'mr-f4', title: 'Overtime Verification', kind: 'action', col: 0, row: 5 },
        { id: 'mr-f5', title: 'Task Allocation & Safety', kind: 'action', col: 0, row: 6 },

        { id: 'mr-o1', title: 'Team Overview & Calendar', kind: 'action', col: 2, row: 2 },
        { id: 'mr-o2', title: 'Leave & WFH Approvals', kind: 'action', col: 2, row: 3 },
        { id: 'mr-o3', title: 'Timesheet Approvals', kind: 'action', col: 2, row: 4 },
        { id: 'mr-o4', title: 'Workload Overview', kind: 'action', col: 2, row: 5 },
        { id: 'mr-o5', title: 'Performance Reviews', kind: 'action', col: 2, row: 6 },

        { id: 'mr-c1', title: 'Employee Directory', kind: 'action', col: 1, row: 3 },
        { id: 'mr-c2', title: 'Attendance Corrections', kind: 'action', col: 1, row: 4 },
        { id: 'mr-c3', title: 'Approval Inbox', kind: 'action', col: 1, row: 5 },
        { id: 'mr-c4', title: 'Reports & Announcements', kind: 'action', col: 1, row: 6 },
      ],
      edges: [
        { source: 'mr-root', target: 'mr-field' },
        { source: 'mr-root', target: 'mr-office' },
        { source: 'mr-field', target: 'mr-common' },
        { source: 'mr-office', target: 'mr-common' },
        { source: 'mr-field', target: 'mr-f1' },
        { source: 'mr-f1', target: 'mr-f2' },
        { source: 'mr-f2', target: 'mr-f3' },
        { source: 'mr-f3', target: 'mr-f4' },
        { source: 'mr-f4', target: 'mr-f5' },
        { source: 'mr-office', target: 'mr-o1' },
        { source: 'mr-o1', target: 'mr-o2' },
        { source: 'mr-o2', target: 'mr-o3' },
        { source: 'mr-o3', target: 'mr-o4' },
        { source: 'mr-o4', target: 'mr-o5' },
        { source: 'mr-common', target: 'mr-c1' },
        { source: 'mr-c1', target: 'mr-c2' },
        { source: 'mr-c2', target: 'mr-c3' },
        { source: 'mr-c3', target: 'mr-c4' },
      ],
    },
  ],

  // =========================================================================
  // TIER 3: MODULE FLOWS PART A (ATTENDANCE, LEAVE, WFH, TIMESHEET)
  // =========================================================================
  [
    {
      id: 'sec-attendance',
      title: '07. Attendance Management',
      subtitle: 'Clock-in verification, breaks, early clock-out & attendance corrections (20 screen states)',
      nodes: [
        {
          id: 'at-home',
          title: 'Attendance Home',
          kind: 'entry',
          col: 1,
          row: 0,
          notes:
            '20 key states: Before shift, Approaching start, Clock-in available, Late clock-in, Missed clock-in, Clocked in, On break, Break exceeded, Approaching end, Early clock-out, Shift completed, Overtime in progress, Missed clock-out, Approved WFH, On leave, Weekly off, Public holiday, Outside geofence, Verification failed, Offline pending sync.',
        },
        { id: 'at-in', title: 'Clocked In?', kind: 'decision', col: 1, row: 1 },
        { id: 'at-clockin', title: 'Clock In', kind: 'action', col: 0, row: 2 },
        { id: 'at-ver-req', title: 'Verification Required?', kind: 'decision', col: 0, row: 3 },
        { id: 'at-loc', title: 'Location / QR / Face', kind: 'screen', col: 0, row: 4 },
        { id: 'at-ver', title: 'Verification', kind: 'decision', col: 0, row: 5 },
        { id: 'at-retry', title: 'Retry / Request Help', kind: 'action', col: 0, row: 6 },
        { id: 'at-ok', title: 'Clock-In Success', kind: 'action', col: 1, row: 5 },

        { id: 'at-active', title: 'Active Shift', kind: 'screen', col: 2, row: 2 },
        { id: 'at-bstart', title: 'Start Break', kind: 'action', col: 2, row: 3 },
        { id: 'at-bend', title: 'End Break', kind: 'action', col: 2, row: 4 },
        { id: 'at-out', title: 'Clock Out', kind: 'action', col: 2, row: 5 },
        { id: 'at-early', title: 'Early Clock Out?', kind: 'decision', col: 2, row: 6 },
        { id: 'at-reason', title: 'Provide Reason / Request', kind: 'screen', col: 1, row: 7 },
        { id: 'at-sum', title: 'Shift Summary', kind: 'screen', col: 2, row: 7 },

        { id: 'at-hist', title: 'Attendance History', kind: 'screen', col: 3, row: 1 },
        { id: 'at-det', title: 'Attendance Details', kind: 'screen', col: 3, row: 2 },
        { id: 'at-corr', title: 'Request Correction', kind: 'screen', col: 3, row: 3 },
        { id: 'at-stat', title: 'Request Status', kind: 'action', col: 3, row: 4 },
      ],
      edges: [
        { source: 'at-home', target: 'at-in' },
        { source: 'at-home', target: 'at-hist' },
        { source: 'at-in', target: 'at-clockin', label: 'No' },
        { source: 'at-in', target: 'at-active', label: 'Yes' },
        { source: 'at-clockin', target: 'at-ver-req' },
        { source: 'at-ver-req', target: 'at-loc', label: 'Yes' },
        { source: 'at-ver-req', target: 'at-ok', label: 'No' },
        { source: 'at-loc', target: 'at-ver' },
        { source: 'at-ver', target: 'at-ok', label: 'Passed' },
        { source: 'at-ver', target: 'at-retry', label: 'Failed' },
        { source: 'at-ok', target: 'at-active' },
        { source: 'at-active', target: 'at-bstart' },
        { source: 'at-bstart', target: 'at-bend' },
        { source: 'at-bend', target: 'at-out' },
        { source: 'at-out', target: 'at-early' },
        { source: 'at-early', target: 'at-reason', label: 'Yes' },
        { source: 'at-early', target: 'at-sum', label: 'No' },
        { source: 'at-reason', target: 'at-sum' },
        { source: 'at-hist', target: 'at-det' },
        { source: 'at-det', target: 'at-corr' },
        { source: 'at-corr', target: 'at-stat' },
      ],
    },
    {
      id: 'sec-leave',
      title: '08. Leave Management',
      subtitle: 'Leave balance, application, manager decision & balance synchronization',
      nodes: [
        { id: 'lv-ov', title: 'Leave Overview', kind: 'entry', col: 1, row: 0 },
        { id: 'lv-bal', title: 'Leave Balance', kind: 'screen', col: 0, row: 1 },
        { id: 'lv-apply', title: 'Apply Leave', kind: 'screen', col: 1, row: 1 },
        { id: 'lv-hist', title: 'Leave History', kind: 'screen', col: 2, row: 1 },
        { id: 'lv-hol', title: 'Holiday Calendar', kind: 'screen', col: 3, row: 1 },

        { id: 'lv-type', title: 'Select Leave Type', kind: 'action', col: 1, row: 2 },
        { id: 'lv-dates', title: 'Select Dates & Duration', kind: 'action', col: 1, row: 3 },
        { id: 'lv-reason', title: 'Reason & Attachments', kind: 'action', col: 1, row: 4 },
        { id: 'lv-review', title: 'Review & Submit', kind: 'action', col: 1, row: 5 },
        { id: 'lv-inbox', title: 'Manager Approval Inbox', kind: 'screen', col: 1, row: 6 },
        { id: 'lv-rdet', title: 'Leave Request Details', kind: 'screen', col: 1, row: 7 },
        { id: 'lv-dec', title: 'Decision', kind: 'decision', col: 1, row: 8 },

        { id: 'lv-app', title: 'Approved', kind: 'action', col: 0, row: 9 },
        { id: 'lv-rej', title: 'Rejected', kind: 'action', col: 1, row: 9 },
        { id: 'lv-rev', title: 'Needs Revision', kind: 'action', col: 2, row: 9 },
        { id: 'lv-upd', title: 'Update Balance & Calendar', kind: 'action', col: 0, row: 10 },
        { id: 'lv-not', title: 'Employee Notification', kind: 'action', col: 1, row: 10 },

        { id: 'lv-det', title: 'Leave Details', kind: 'screen', col: 2, row: 2 },
        { id: 'lv-can', title: 'Cancel / Withdraw', kind: 'action', col: 2, row: 3 },
      ],
      edges: [
        { source: 'lv-ov', target: 'lv-bal' },
        { source: 'lv-ov', target: 'lv-apply' },
        { source: 'lv-ov', target: 'lv-hist' },
        { source: 'lv-ov', target: 'lv-hol' },
        { source: 'lv-apply', target: 'lv-type' },
        { source: 'lv-type', target: 'lv-dates' },
        { source: 'lv-dates', target: 'lv-reason' },
        { source: 'lv-reason', target: 'lv-review' },
        { source: 'lv-review', target: 'lv-inbox' },
        { source: 'lv-inbox', target: 'lv-rdet' },
        { source: 'lv-rdet', target: 'lv-dec' },
        { source: 'lv-dec', target: 'lv-app', label: 'Approve' },
        { source: 'lv-dec', target: 'lv-rej', label: 'Reject' },
        { source: 'lv-dec', target: 'lv-rev', label: 'Return' },
        { source: 'lv-app', target: 'lv-upd' },
        { source: 'lv-upd', target: 'lv-not' },
        { source: 'lv-rej', target: 'lv-not' },
        { source: 'lv-rev', target: 'lv-not' },
        { source: 'lv-hist', target: 'lv-det' },
        { source: 'lv-det', target: 'lv-can' },
      ],
    },
    {
      id: 'sec-wfh',
      title: '09. Work From Home (WFH)',
      subtitle: 'Remote work approval triggering conditional Remote Clock-In shift',
      nodes: [
        { id: 'wf-ov', title: 'WFH Overview', kind: 'entry', col: 1, row: 0 },
        { id: 'wf-req', title: 'Request WFH', kind: 'screen', col: 0, row: 1 },
        { id: 'wf-hist', title: 'WFH History', kind: 'screen', col: 2, row: 1 },
        { id: 'wf-rdet', title: 'Request Details', kind: 'screen', col: 2, row: 2 },

        { id: 'wf-date', title: 'Select Date', kind: 'action', col: 0, row: 2 },
        { id: 'wf-loc', title: 'Reason & Work Location', kind: 'action', col: 0, row: 3 },
        { id: 'wf-sub', title: 'Submit Request', kind: 'action', col: 0, row: 4 },
        { id: 'wf-mgr', title: 'Manager Approval', kind: 'screen', col: 0, row: 5 },
        { id: 'wf-dec', title: 'Approved?', kind: 'decision', col: 0, row: 6 },
        { id: 'wf-rej', title: 'Rejected / Revision', kind: 'action', col: 2, row: 6 },
        { id: 'wf-sch', title: 'WFH Scheduled', kind: 'action', col: 0, row: 7 },
        { id: 'wf-rci', title: 'Remote Clock-In Available', kind: 'screen', col: 0, row: 8 },
        { id: 'wf-ract', title: 'Remote Active Shift', kind: 'screen', col: 1, row: 8 },
        { id: 'wf-rco', title: 'Remote Clock-Out', kind: 'action', col: 1, row: 9 },
        { id: 'wf-rec', title: 'Attendance Recorded', kind: 'action', col: 2, row: 9 },
      ],
      edges: [
        { source: 'wf-ov', target: 'wf-req' },
        { source: 'wf-ov', target: 'wf-hist' },
        { source: 'wf-hist', target: 'wf-rdet' },
        { source: 'wf-req', target: 'wf-date' },
        { source: 'wf-date', target: 'wf-loc' },
        { source: 'wf-loc', target: 'wf-sub' },
        { source: 'wf-sub', target: 'wf-mgr' },
        { source: 'wf-mgr', target: 'wf-dec' },
        { source: 'wf-dec', target: 'wf-rej', label: 'No' },
        { source: 'wf-dec', target: 'wf-sch', label: 'Yes' },
        { source: 'wf-sch', target: 'wf-rci' },
        { source: 'wf-rci', target: 'wf-ract' },
        { source: 'wf-ract', target: 'wf-rco' },
        { source: 'wf-rco', target: 'wf-rec' },
      ],
    },
    {
      id: 'sec-timesheet',
      title: '10. Timesheet Management',
      subtitle: 'Weekly project hours logging, validation, manager review & locking',
      nodes: [
        { id: 'ts-ov', title: 'Timesheet Overview', kind: 'entry', col: 1, row: 0 },
        { id: 'ts-cur', title: 'Current Week', kind: 'screen', col: 0, row: 1 },
        { id: 'ts-prev', title: 'Previous Timesheets', kind: 'screen', col: 2, row: 1 },
        { id: 'ts-det', title: 'Timesheet Details', kind: 'screen', col: 2, row: 2 },

        { id: 'ts-day', title: 'Select Working Day', kind: 'action', col: 0, row: 2 },
        { id: 'ts-proj', title: 'Add Project / Task', kind: 'action', col: 0, row: 3 },
        { id: 'ts-hrs', title: 'Enter Hours & Description', kind: 'action', col: 0, row: 4 },
        { id: 'ts-draft', title: 'Save Draft', kind: 'action', col: 0, row: 5 },
        { id: 'ts-sum', title: 'Weekly Summary', kind: 'screen', col: 0, row: 6 },
        { id: 'ts-val', title: 'Validation Passed?', kind: 'decision', col: 1, row: 6 },
        { id: 'ts-sub', title: 'Submit Timesheet', kind: 'action', col: 1, row: 7 },
        { id: 'ts-mgr', title: 'Manager Review', kind: 'screen', col: 1, row: 8 },
        { id: 'ts-dec', title: 'Decision', kind: 'decision', col: 1, row: 9 },
        { id: 'ts-app', title: 'Approved Timesheet', kind: 'action', col: 0, row: 10 },
        { id: 'ts-lock', title: 'Locked Timesheet', kind: 'action', col: 1, row: 10 },
        { id: 'ts-rev', title: 'Revision Required', kind: 'action', col: 2, row: 9 },
      ],
      edges: [
        { source: 'ts-ov', target: 'ts-cur' },
        { source: 'ts-ov', target: 'ts-prev' },
        { source: 'ts-prev', target: 'ts-det' },
        { source: 'ts-cur', target: 'ts-day' },
        { source: 'ts-day', target: 'ts-proj' },
        { source: 'ts-proj', target: 'ts-hrs' },
        { source: 'ts-hrs', target: 'ts-draft' },
        { source: 'ts-draft', target: 'ts-sum' },
        { source: 'ts-sum', target: 'ts-val' },
        { source: 'ts-val', target: 'ts-hrs', label: 'No', dashed: true },
        { source: 'ts-val', target: 'ts-sub', label: 'Yes' },
        { source: 'ts-sub', target: 'ts-mgr' },
        { source: 'ts-mgr', target: 'ts-dec' },
        { source: 'ts-dec', target: 'ts-app', label: 'Approve' },
        { source: 'ts-dec', target: 'ts-rev', label: 'Return' },
        { source: 'ts-app', target: 'ts-lock' },
        { source: 'ts-rev', target: 'ts-day', dashed: true },
      ],
    },
  ],

  // =========================================================================
  // TIER 4: MODULE FLOWS PART B (SHIFT, OVERTIME, REIMBURSEMENT, PAYROLL)
  // =========================================================================
  [
    {
      id: 'sec-shift',
      title: '11. Shift Management',
      subtitle: 'Employee shift change / peer swap requests & manager roster publishing',
      nodes: [
        { id: 'sh-root', title: 'My Shifts', kind: 'entry', col: 1, row: 0 },
        { id: 'sh-cal', title: 'Shift Calendar', kind: 'screen', col: 0, row: 1 },
        { id: 'sh-det', title: 'Shift Details', kind: 'screen', col: 1, row: 1 },
        { id: 'sh-chg', title: 'Request Shift Change', kind: 'action', col: 0, row: 2 },
        { id: 'sh-swap', title: 'Request Shift Swap', kind: 'action', col: 1, row: 2 },
        { id: 'sh-pref', title: 'Select Preferred Shift', kind: 'action', col: 0, row: 3 },
        { id: 'sh-elig', title: 'Select Eligible Employee', kind: 'action', col: 1, row: 3 },
        { id: 'sh-cons', title: 'Employee Consent', kind: 'decision', col: 1, row: 4 },
        { id: 'sh-mgr', title: 'Manager Review', kind: 'screen', col: 0, row: 5 },
        { id: 'sh-dec', title: 'Approved?', kind: 'decision', col: 0, row: 6 },
        { id: 'sh-upd', title: 'Updated Shift Roster', kind: 'action', col: 0, row: 7 },
        { id: 'sh-rej', title: 'Request Rejected', kind: 'action', col: 1, row: 7 },

        { id: 'sh-mroot', title: 'Manager Shift Mgmt', kind: 'entry', col: 2, row: 0 },
        { id: 'sh-mcreate', title: 'Create / Edit Roster', kind: 'screen', col: 2, row: 1 },
        { id: 'sh-massign', title: 'Assign Employees', kind: 'action', col: 2, row: 2 },
        { id: 'sh-mconf', title: 'Review Conflicts', kind: 'decision', col: 2, row: 3 },
        { id: 'sh-mpub', title: 'Publish Roster', kind: 'action', col: 2, row: 4 },
      ],
      edges: [
        { source: 'sh-root', target: 'sh-cal' },
        { source: 'sh-root', target: 'sh-det' },
        { source: 'sh-det', target: 'sh-chg' },
        { source: 'sh-det', target: 'sh-swap' },
        { source: 'sh-chg', target: 'sh-pref' },
        { source: 'sh-pref', target: 'sh-mgr' },
        { source: 'sh-swap', target: 'sh-elig' },
        { source: 'sh-elig', target: 'sh-cons' },
        { source: 'sh-cons', target: 'sh-mgr', label: 'Consented' },
        { source: 'sh-mgr', target: 'sh-dec' },
        { source: 'sh-dec', target: 'sh-upd', label: 'Yes' },
        { source: 'sh-dec', target: 'sh-rej', label: 'No' },
        { source: 'sh-mroot', target: 'sh-mcreate' },
        { source: 'sh-mcreate', target: 'sh-massign' },
        { source: 'sh-massign', target: 'sh-mconf' },
        { source: 'sh-mconf', target: 'sh-mpub' },
      ],
    },
    {
      id: 'sec-overtime',
      title: '12. Overtime Management',
      subtitle: 'Overtime approval, execution, supervisor verification & payroll handoff',
      nodes: [
        { id: 'ot-ov', title: 'Overtime Overview', kind: 'entry', col: 1, row: 0 },
        { id: 'ot-req', title: 'Request Overtime', kind: 'screen', col: 0, row: 1 },
        { id: 'ot-hist', title: 'Overtime History', kind: 'screen', col: 2, row: 1 },
        { id: 'ot-date', title: 'Select Date & Hours', kind: 'action', col: 0, row: 2 },
        { id: 'ot-reason', title: 'Provide Reason', kind: 'action', col: 0, row: 3 },
        { id: 'ot-sub', title: 'Submit Request', kind: 'action', col: 0, row: 4 },
        { id: 'ot-mgr', title: 'Manager Approval', kind: 'screen', col: 0, row: 5 },
        { id: 'ot-dec', title: 'Approved?', kind: 'decision', col: 0, row: 6 },
        { id: 'ot-rej', title: 'Rejected', kind: 'action', col: 2, row: 6 },
        { id: 'ot-perf', title: 'Perform Overtime', kind: 'action', col: 0, row: 7 },
        { id: 'ot-act', title: 'Actual Hours Recorded', kind: 'action', col: 1, row: 7 },
        { id: 'ot-sup', title: 'Supervisor Verification', kind: 'screen', col: 1, row: 8 },
        { id: 'ot-payh', title: 'Approved Payable Hours', kind: 'action', col: 1, row: 9 },
        { id: 'ot-pay', title: 'Payroll Processing', kind: 'action', col: 2, row: 9 },
        { id: 'ot-earn', title: 'Overtime Earnings', kind: 'action', col: 2, row: 8 },
      ],
      edges: [
        { source: 'ot-ov', target: 'ot-req' },
        { source: 'ot-ov', target: 'ot-hist' },
        { source: 'ot-req', target: 'ot-date' },
        { source: 'ot-date', target: 'ot-reason' },
        { source: 'ot-reason', target: 'ot-sub' },
        { source: 'ot-sub', target: 'ot-mgr' },
        { source: 'ot-mgr', target: 'ot-dec' },
        { source: 'ot-dec', target: 'ot-rej', label: 'No' },
        { source: 'ot-dec', target: 'ot-perf', label: 'Yes' },
        { source: 'ot-perf', target: 'ot-act' },
        { source: 'ot-act', target: 'ot-sup' },
        { source: 'ot-sup', target: 'ot-payh' },
        { source: 'ot-payh', target: 'ot-pay' },
        { source: 'ot-pay', target: 'ot-earn' },
        { source: 'ot-hist', target: 'ot-earn' },
      ],
    },
    {
      id: 'sec-reimbursement',
      title: '13. Reimbursement & Expenses',
      subtitle: 'Receipt upload, manager approval, accounts verification & settlement',
      nodes: [
        { id: 'rb-ov', title: 'Reimbursement Overview', kind: 'entry', col: 1, row: 0 },
        { id: 'rb-create', title: 'Create Claim', kind: 'screen', col: 0, row: 1 },
        { id: 'rb-hist', title: 'Claim History', kind: 'screen', col: 2, row: 1 },
        { id: 'rb-det', title: 'Claim Details & Timeline', kind: 'screen', col: 2, row: 2 },
        { id: 'rb-cat', title: 'Select Expense Category', kind: 'action', col: 0, row: 2 },
        { id: 'rb-amt', title: 'Amount & Expense Date', kind: 'action', col: 0, row: 3 },
        { id: 'rb-rcpt', title: 'Upload Receipt', kind: 'action', col: 0, row: 4 },
        { id: 'rb-sub', title: 'Review & Submit', kind: 'action', col: 0, row: 5 },
        { id: 'rb-mgr', title: 'Manager Approval', kind: 'screen', col: 0, row: 6 },
        { id: 'rb-dec', title: 'Approved?', kind: 'decision', col: 0, row: 7 },
        { id: 'rb-rej', title: 'Rejected / Returned', kind: 'action', col: 2, row: 7 },
        { id: 'rb-acc', title: 'Accounts Verification', kind: 'screen', col: 0, row: 8 },
        { id: 'rb-pay', title: 'Payment Processing', kind: 'action', col: 1, row: 8 },
        { id: 'rb-done', title: 'Reimbursed', kind: 'action', col: 2, row: 8 },
      ],
      edges: [
        { source: 'rb-ov', target: 'rb-create' },
        { source: 'rb-ov', target: 'rb-hist' },
        { source: 'rb-hist', target: 'rb-det' },
        { source: 'rb-create', target: 'rb-cat' },
        { source: 'rb-cat', target: 'rb-amt' },
        { source: 'rb-amt', target: 'rb-rcpt' },
        { source: 'rb-rcpt', target: 'rb-sub' },
        { source: 'rb-sub', target: 'rb-mgr' },
        { source: 'rb-mgr', target: 'rb-dec' },
        { source: 'rb-dec', target: 'rb-rej', label: 'No' },
        { source: 'rb-dec', target: 'rb-acc', label: 'Yes' },
        { source: 'rb-acc', target: 'rb-pay' },
        { source: 'rb-pay', target: 'rb-done' },
      ],
    },
    {
      id: 'sec-payroll',
      title: '14. Payroll & Compensation',
      subtitle: 'Payslips, salary breakdown, statutory tax/PF/ESI & payroll query ticketing',
      nodes: [
        {
          id: 'py-root',
          title: 'My Payroll',
          kind: 'entry',
          col: 2,
          row: 0,
          notes: 'Statutory components (PF/ESI/NPS, TDS/PT/LWF, Form 16) render only when applicable to the employee.',
        },
        { id: 'py-ov', title: 'Salary Overview', kind: 'screen', col: 0, row: 1 },
        { id: 'py-slips', title: 'Payslips', kind: 'screen', col: 1, row: 1 },
        { id: 'py-struct', title: 'Salary Structure', kind: 'screen', col: 2, row: 1 },
        { id: 'py-tax', title: 'Tax & Contributions', kind: 'screen', col: 3, row: 1 },
        { id: 'py-bank', title: 'Bank Details', kind: 'screen', col: 0, row: 2 },
        { id: 'py-q', title: 'Salary Queries', kind: 'screen', col: 4, row: 1 },

        { id: 'py-month', title: 'Select Month', kind: 'action', col: 1, row: 2 },
        { id: 'py-pdet', title: 'Payslip Details', kind: 'screen', col: 1, row: 3 },
        { id: 'py-dl', title: 'Download Payslip', kind: 'action', col: 1, row: 4 },

        { id: 'py-earn', title: 'Earnings', kind: 'action', col: 2, row: 2 },
        { id: 'py-ded', title: 'Deductions', kind: 'action', col: 2, row: 3 },
        { id: 'py-ben', title: 'Benefits', kind: 'action', col: 2, row: 4 },

        { id: 'py-pf', title: 'PF / ESI / NPS', kind: 'action', col: 3, row: 2 },
        { id: 'py-tds', title: 'TDS / PT / LWF', kind: 'action', col: 3, row: 3 },
        { id: 'py-decl', title: 'Tax Declaration', kind: 'action', col: 3, row: 4 },
        { id: 'py-f16', title: 'Form 16', kind: 'action', col: 3, row: 5 },

        { id: 'py-tkt', title: 'Raise Payroll Ticket', kind: 'action', col: 4, row: 2 },
        { id: 'py-res', title: 'Track Resolution', kind: 'action', col: 4, row: 3 },
      ],
      edges: [
        { source: 'py-root', target: 'py-ov' },
        { source: 'py-root', target: 'py-slips' },
        { source: 'py-root', target: 'py-struct' },
        { source: 'py-root', target: 'py-tax' },
        { source: 'py-root', target: 'py-bank' },
        { source: 'py-root', target: 'py-q' },
        { source: 'py-slips', target: 'py-month' },
        { source: 'py-month', target: 'py-pdet' },
        { source: 'py-pdet', target: 'py-dl' },
        { source: 'py-struct', target: 'py-earn' },
        { source: 'py-earn', target: 'py-ded' },
        { source: 'py-ded', target: 'py-ben' },
        { source: 'py-tax', target: 'py-pf' },
        { source: 'py-pf', target: 'py-tds' },
        { source: 'py-tds', target: 'py-decl' },
        { source: 'py-decl', target: 'py-f16' },
        { source: 'py-q', target: 'py-tkt' },
        { source: 'py-tkt', target: 'py-res' },
      ],
    },
  ],

  // =========================================================================
  // TIER 5: CENTRALIZED APPROVALS, ME, MY TEAM, HELP/SETTINGS, ADMIN PORTAL
  // =========================================================================
  [
    {
      id: 'sec-approvals',
      title: '15. Centralized Manager Approval Flow',
      subtitle: 'Unified reusable approval engine across Leave, WFH, Timesheets, Shifts, OT & Claims',
      nodes: [
        {
          id: 'ap-inbox',
          title: 'Approval Inbox',
          kind: 'entry',
          col: 1,
          row: 0,
          notes:
            'Supports: Leave, WFH, Timesheets, Attendance Corrections, Shift Changes, Overtime, Reimbursements, Early Departure, and Employee Info Changes.',
        },
        { id: 'ap-all', title: 'All Requests', kind: 'action', col: 0, row: 1 },
        { id: 'ap-pend', title: 'Pending', kind: 'action', col: 1, row: 1 },
        { id: 'ap-comp', title: 'Completed', kind: 'action', col: 2, row: 1 },
        { id: 'ap-flt', title: 'Filter by Request Type', kind: 'action', col: 1, row: 2 },
        { id: 'ap-det', title: 'Request Details', kind: 'screen', col: 1, row: 3 },

        { id: 'ap-emp', title: 'Employee Information', kind: 'action', col: 0, row: 4 },
        { id: 'ap-info', title: 'Request Information', kind: 'action', col: 1, row: 4 },
        { id: 'ap-pol', title: 'Policy & Conflict Check', kind: 'action', col: 2, row: 4 },
        { id: 'ap-hist', title: 'Approval History', kind: 'action', col: 3, row: 4 },

        { id: 'ap-act', title: 'Action Decision', kind: 'decision', col: 1, row: 5 },
        { id: 'ap-ok', title: 'Approve', kind: 'action', col: 0, row: 6 },
        { id: 'ap-rej', title: 'Reject with Reason', kind: 'action', col: 1, row: 6 },
        { id: 'ap-rev', title: 'Request Revision', kind: 'action', col: 2, row: 6 },
        { id: 'ap-fwd', title: 'Forward if Permitted', kind: 'action', col: 3, row: 6 },

        { id: 'ap-upd', title: 'Update Related Module', kind: 'action', col: 0, row: 7 },
        { id: 'ap-not', title: 'Notify Employee', kind: 'action', col: 1, row: 7 },
        { id: 'ap-next', title: 'Next Approver', kind: 'action', col: 3, row: 7 },
      ],
      edges: [
        { source: 'ap-inbox', target: 'ap-all' },
        { source: 'ap-inbox', target: 'ap-pend' },
        { source: 'ap-inbox', target: 'ap-comp' },
        { source: 'ap-pend', target: 'ap-flt' },
        { source: 'ap-flt', target: 'ap-det' },
        { source: 'ap-det', target: 'ap-emp' },
        { source: 'ap-det', target: 'ap-info' },
        { source: 'ap-det', target: 'ap-pol' },
        { source: 'ap-det', target: 'ap-hist' },
        { source: 'ap-info', target: 'ap-act' },
        { source: 'ap-act', target: 'ap-ok' },
        { source: 'ap-act', target: 'ap-rej' },
        { source: 'ap-act', target: 'ap-rev' },
        { source: 'ap-act', target: 'ap-fwd' },
        { source: 'ap-ok', target: 'ap-upd' },
        { source: 'ap-upd', target: 'ap-not' },
        { source: 'ap-rej', target: 'ap-not' },
        { source: 'ap-rev', target: 'ap-not' },
        { source: 'ap-fwd', target: 'ap-next' },
      ],
    },
    {
      id: 'sec-me',
      title: '16. Me — Personal Workspace',
      subtitle: 'Complete personal self-service hierarchy across Profile, Time, Compensation & Settings',
      nodes: [
        { id: 'me-root', title: 'Me', kind: 'entry', col: 3, row: 0 },
        { id: 'me-prof', title: 'My Profile', kind: 'screen', col: 0, row: 1 },
        { id: 'me-time', title: 'Time & Attendance', kind: 'screen', col: 1, row: 1 },
        { id: 'me-comp', title: 'Compensation', kind: 'screen', col: 2, row: 1 },
        { id: 'me-reqs', title: 'My Requests', kind: 'screen', col: 3, row: 1 },
        { id: 'me-docs', title: 'Documents', kind: 'screen', col: 4, row: 1 },
        { id: 'me-perf', title: 'Career & Performance', kind: 'screen', col: 5, row: 1 },
        { id: 'me-set', title: 'Settings', kind: 'screen', col: 6, row: 1 },

        { id: 'me-p1', title: 'Personal & Employment Info', kind: 'action', col: 0, row: 2 },
        { id: 'me-p2', title: 'Contact & Emergency', kind: 'action', col: 0, row: 3 },
        { id: 'me-p3', title: 'Bank Information', kind: 'action', col: 0, row: 4 },

        { id: 'me-t1', title: 'Attendance & Leave', kind: 'action', col: 1, row: 2 },
        { id: 'me-t2', title: 'WFH & Timesheets', kind: 'action', col: 1, row: 3 },
        { id: 'me-t3', title: 'Shifts & Overtime', kind: 'action', col: 1, row: 4 },

        { id: 'me-c1', title: 'Salary & Payslips', kind: 'action', col: 2, row: 2 },
        { id: 'me-c2', title: 'Reimbursements', kind: 'action', col: 2, row: 3 },
        { id: 'me-c3', title: 'Tax & Benefits', kind: 'action', col: 2, row: 4 },

        { id: 'me-d1', title: 'Personal Documents', kind: 'action', col: 4, row: 2 },
        { id: 'me-d2', title: 'Company Policies', kind: 'action', col: 4, row: 3 },
        { id: 'me-d3', title: 'Letters & Certificates', kind: 'action', col: 4, row: 4 },

        { id: 'me-k1', title: 'Goals', kind: 'action', col: 5, row: 2 },
        { id: 'me-k2', title: 'Performance Reviews', kind: 'action', col: 5, row: 3 },
        { id: 'me-k3', title: 'Training', kind: 'action', col: 5, row: 4 },

        { id: 'me-s1', title: 'Notifications & Language', kind: 'action', col: 6, row: 2 },
        { id: 'me-s2', title: 'Security & Appearance', kind: 'action', col: 6, row: 3 },
        { id: 'me-s3', title: 'Logout', kind: 'action', col: 6, row: 4 },
      ],
      edges: [
        { source: 'me-root', target: 'me-prof' },
        { source: 'me-root', target: 'me-time' },
        { source: 'me-root', target: 'me-comp' },
        { source: 'me-root', target: 'me-reqs' },
        { source: 'me-root', target: 'me-docs' },
        { source: 'me-root', target: 'me-perf' },
        { source: 'me-root', target: 'me-set' },
        { source: 'me-prof', target: 'me-p1' },
        { source: 'me-p1', target: 'me-p2' },
        { source: 'me-p2', target: 'me-p3' },
        { source: 'me-time', target: 'me-t1' },
        { source: 'me-t1', target: 'me-t2' },
        { source: 'me-t2', target: 'me-t3' },
        { source: 'me-comp', target: 'me-c1' },
        { source: 'me-c1', target: 'me-c2' },
        { source: 'me-c2', target: 'me-c3' },
        { source: 'me-docs', target: 'me-d1' },
        { source: 'me-d1', target: 'me-d2' },
        { source: 'me-d2', target: 'me-d3' },
        { source: 'me-perf', target: 'me-k1' },
        { source: 'me-k1', target: 'me-k2' },
        { source: 'me-k2', target: 'me-k3' },
        { source: 'me-set', target: 'me-s1' },
        { source: 'me-s1', target: 'me-s2' },
        { source: 'me-s2', target: 'me-s3' },
      ],
    },
    {
      id: 'sec-team',
      title: '17. My Team — Role Hierarchy',
      subtitle: 'Permission-scoped colleague directory for Employees vs Reporting Hierarchy for Managers',
      nodes: [
        { id: 'tm-root', title: 'My Team', kind: 'entry', col: 1, row: 0 },
        { id: 'tm-perm', title: 'Management Permission?', kind: 'decision', col: 1, row: 1 },
        { id: 'tm-emp', title: 'Employee Team View', kind: 'screen', col: 0, row: 2 },
        { id: 'tm-mgr', title: 'Manager Team View', kind: 'screen', col: 2, row: 2 },

        { id: 'tm-e1', title: 'Team Directory', kind: 'action', col: 0, row: 3 },
        { id: 'tm-e2', title: 'Reporting Manager', kind: 'action', col: 0, row: 4 },
        { id: 'tm-e3', title: 'Organization Chart', kind: 'action', col: 0, row: 5 },
        { id: 'tm-e4', title: 'Team Calendar', kind: 'action', col: 0, row: 6 },

        { id: 'tm-m1', title: 'Team Dashboard', kind: 'action', col: 1, row: 3 },
        { id: 'tm-m2', title: 'Employee Directory', kind: 'screen', col: 2, row: 3 },
        { id: 'tm-m3', title: 'Employee Profile', kind: 'screen', col: 2, row: 4 },
        {
          id: 'tm-m4',
          title: 'Overview · Attendance · Leave',
          kind: 'action',
          col: 2,
          row: 5,
        },
        {
          id: 'tm-m5',
          title: 'Timesheets · Shifts · Perf · Actions',
          kind: 'action',
          col: 2,
          row: 6,
        },
        { id: 'tm-m6', title: 'Approval Inbox & Attendance', kind: 'action', col: 3, row: 3 },
        { id: 'tm-m7', title: 'Shift Roster & Timesheets', kind: 'action', col: 3, row: 4 },
        { id: 'tm-m8', title: 'Overtime & Task Allocation', kind: 'action', col: 3, row: 5 },
        { id: 'tm-m9', title: 'Team Reports', kind: 'action', col: 3, row: 6 },
      ],
      edges: [
        { source: 'tm-root', target: 'tm-perm' },
        { source: 'tm-perm', target: 'tm-emp', label: 'No' },
        { source: 'tm-perm', target: 'tm-mgr', label: 'Yes' },
        { source: 'tm-emp', target: 'tm-e1' },
        { source: 'tm-e1', target: 'tm-e2' },
        { source: 'tm-e2', target: 'tm-e3' },
        { source: 'tm-e3', target: 'tm-e4' },
        { source: 'tm-mgr', target: 'tm-m1' },
        { source: 'tm-mgr', target: 'tm-m2' },
        { source: 'tm-m2', target: 'tm-m3' },
        { source: 'tm-m3', target: 'tm-m4' },
        { source: 'tm-m4', target: 'tm-m5' },
        { source: 'tm-mgr', target: 'tm-m6' },
        { source: 'tm-m6', target: 'tm-m7' },
        { source: 'tm-m7', target: 'tm-m8' },
        { source: 'tm-m8', target: 'tm-m9' },
      ],
    },
    {
      id: 'sec-help-notif',
      title: '18. Help, Notifications & Settings',
      subtitle: 'Support ticketing, knowledge base, push/WhatsApp alerts & biometric security',
      nodes: [
        {
          id: 'hl-root',
          title: 'Help & Support',
          kind: 'entry',
          col: 1,
          row: 0,
          notes:
            'Ticket department routing: Attendance -> HR/Manager, Salary/Reimbursement -> Accounts, Leave -> HR, Workplace -> Admin, Safety -> Safety Officer, App -> IT Support, Grievance -> Authorized HR.',
        },
        { id: 'hl-ctr', title: 'Help Center', kind: 'screen', col: 0, row: 1 },
        { id: 'hl-raise', title: 'Raise a Ticket', kind: 'screen', col: 1, row: 1 },
        { id: 'hl-tkt', title: 'My Tickets', kind: 'screen', col: 2, row: 1 },
        { id: 'hl-hr', title: 'Contact HR / Emergency', kind: 'action', col: 0, row: 4 },

        { id: 'hl-srch', title: 'Search Articles', kind: 'action', col: 0, row: 2 },
        { id: 'hl-art', title: 'Article Details', kind: 'screen', col: 0, row: 3 },

        { id: 'hl-cat', title: 'Category & Description', kind: 'action', col: 1, row: 2 },
        { id: 'hl-att', title: 'Attachment & Submit', kind: 'action', col: 1, row: 3 },
        { id: 'hl-tdet', title: 'Ticket Details & Chat', kind: 'screen', col: 2, row: 2 },
        { id: 'hl-res', title: 'Resolution & Feedback', kind: 'action', col: 2, row: 3 },

        { id: 'nf-root', title: 'Notifications', kind: 'entry', col: 3, row: 0 },
        { id: 'nf-flt', title: 'All · Unread · Action Req.', kind: 'screen', col: 3, row: 1 },
        { id: 'nf-det', title: 'Notification Details', kind: 'screen', col: 3, row: 2 },
        { id: 'nf-act', title: 'Relevant Action Page', kind: 'action', col: 3, row: 3 },
        { id: 'nf-ann', title: 'Announcements & Details', kind: 'screen', col: 3, row: 4 },

        { id: 'st-root', title: 'Settings', kind: 'entry', col: 4, row: 0 },
        { id: 'st-np', title: 'Notification Preferences', kind: 'screen', col: 4, row: 1 },
        { id: 'st-ch', title: 'Push · Email · WhatsApp', kind: 'action', col: 4, row: 2 },
        { id: 'st-sec', title: 'Security (Pass · Biometric)', kind: 'screen', col: 4, row: 3 },
        { id: 'st-gen', title: 'Language · Appearance · About', kind: 'action', col: 4, row: 4 },
      ],
      edges: [
        { source: 'hl-root', target: 'hl-ctr' },
        { source: 'hl-root', target: 'hl-raise' },
        { source: 'hl-root', target: 'hl-tkt' },
        { source: 'hl-root', target: 'hl-hr' },
        { source: 'hl-ctr', target: 'hl-srch' },
        { source: 'hl-srch', target: 'hl-art' },
        { source: 'hl-raise', target: 'hl-cat' },
        { source: 'hl-cat', target: 'hl-att' },
        { source: 'hl-att', target: 'hl-tdet' },
        { source: 'hl-tkt', target: 'hl-tdet' },
        { source: 'hl-tdet', target: 'hl-res' },
        { source: 'nf-root', target: 'nf-flt' },
        { source: 'nf-flt', target: 'nf-det' },
        { source: 'nf-det', target: 'nf-act' },
        { source: 'nf-root', target: 'nf-ann' },
        { source: 'st-root', target: 'st-np' },
        { source: 'st-np', target: 'st-ch' },
        { source: 'st-root', target: 'st-sec' },
        { source: 'st-root', target: 'st-gen' },
      ],
    },
    {
      id: 'sec-admin',
      title: '19. HR, Admin & Accounts Portal',
      subtitle: 'Desktop web administration portal for HR lifecycle, payroll runs & RBAC config',
      nodes: [
        {
          id: 'ad-root',
          title: 'Taurus Admin Portal',
          kind: 'entry',
          col: 1,
          row: 0,
          notes:
            'Desktop web portal keeping heavy administrative & payroll operations separate from the mobile app (~132 unique mobile screens across P0-P2 phases).',
        },
        { id: 'ad-hr', title: 'HR Dashboard', kind: 'screen', col: 0, row: 1 },
        { id: 'ad-acc', title: 'Accounts Dashboard', kind: 'screen', col: 1, row: 1 },
        { id: 'ad-sys', title: 'System Administration', kind: 'screen', col: 3, row: 1 },

        { id: 'ad-h1', title: 'Employee Mgmt & Lifecycle', kind: 'action', col: 0, row: 2 },
        { id: 'ad-h2', title: 'Attendance & Leave Policies', kind: 'action', col: 0, row: 3 },
        { id: 'ad-h3', title: 'Shift & Roster Mgmt', kind: 'action', col: 0, row: 4 },
        { id: 'ad-h4', title: 'Performance & Grievances', kind: 'action', col: 0, row: 5 },

        { id: 'ad-a1', title: 'Leave, Attendance & Joiners', kind: 'action', col: 1, row: 2 },
        { id: 'ad-a2', title: 'Bonus, OT & Reimbursements', kind: 'action', col: 1, row: 3 },
        { id: 'ad-a3', title: 'Holds, Arrears & Overrides', kind: 'action', col: 1, row: 4 },
        { id: 'ad-a4', title: 'Payroll Calculation', kind: 'screen', col: 2, row: 2 },
        { id: 'ad-a5', title: 'Payroll Review & Approval', kind: 'screen', col: 2, row: 3 },
        { id: 'ad-a6', title: 'Salary Disbursement', kind: 'action', col: 2, row: 4 },
        { id: 'ad-a7', title: 'Reconciliation & Payslips', kind: 'action', col: 2, row: 5 },
        { id: 'ad-a8', title: 'Reports & Payroll Closure', kind: 'action', col: 2, row: 6 },

        { id: 'ad-s1', title: 'Roles & Permissions', kind: 'action', col: 3, row: 2 },
        { id: 'ad-s2', title: 'Organization Settings', kind: 'action', col: 3, row: 3 },
        { id: 'ad-s3', title: 'Automations & Integrations', kind: 'action', col: 3, row: 4 },
        { id: 'ad-s4', title: 'Audit Logs', kind: 'action', col: 3, row: 5 },
      ],
      edges: [
        { source: 'ad-root', target: 'ad-hr' },
        { source: 'ad-root', target: 'ad-acc' },
        { source: 'ad-root', target: 'ad-sys' },
        { source: 'ad-hr', target: 'ad-h1' },
        { source: 'ad-h1', target: 'ad-h2' },
        { source: 'ad-h2', target: 'ad-h3' },
        { source: 'ad-h3', target: 'ad-h4' },
        { source: 'ad-acc', target: 'ad-a1' },
        { source: 'ad-a1', target: 'ad-a2' },
        { source: 'ad-a2', target: 'ad-a3' },
        { source: 'ad-a3', target: 'ad-a4' },
        { source: 'ad-a4', target: 'ad-a5' },
        { source: 'ad-a5', target: 'ad-a6' },
        { source: 'ad-a6', target: 'ad-a7' },
        { source: 'ad-a7', target: 'ad-a8' },
        { source: 'ad-sys', target: 'ad-s1' },
        { source: 'ad-s1', target: 'ad-s2' },
        { source: 'ad-s2', target: 'ad-s3' },
        { source: 'ad-s3', target: 'ad-s4' },
      ],
    },
  ],
];

const CROSS_FLOW_EDGES: Array<{ source: string; target: string; label?: string }> = [
  { source: 'm-login', target: 'a-splash', label: 'Onboarding Flow' },
  { source: 'm-emp-home', target: 'bc-home', label: 'Blue-Collar' },
  { source: 'm-emp-home', target: 'wc-home', label: 'White-Collar' },
  { source: 'm-mgr-home', target: 'mg-home', label: 'Manager Experience' },
  { source: 'mg-home', target: 'mr-root', label: 'Role Specialization' },
  { source: 'bc-att', target: 'at-home', label: 'Attendance Flow' },
  { source: 'wc-att', target: 'at-home', label: 'Attendance Flow' },
  { source: 'wc-qa-leave', target: 'lv-ov', label: 'Leave Flow' },
  { source: 'wc-qa-wfh', target: 'wf-ov', label: 'WFH Flow' },
  { source: 'wc-qa-ts', target: 'ts-ov', label: 'Timesheet Flow' },
  { source: 'bc-shifts', target: 'sh-root', label: 'Shift Flow' },
  { source: 'bc-qa-ot', target: 'ot-ov', label: 'Overtime Flow' },
  { source: 'wc-me-reimb', target: 'rb-ov', label: 'Reimbursement Flow' },
  { source: 'wc-me-pay', target: 'py-root', label: 'Payroll Flow' },
  { source: 'mg-inbox', target: 'ap-inbox', label: 'Unified Approvals' },
  { source: 'm-emp-me', target: 'me-root', label: 'Me Section' },
  { source: 'm-emp-team', target: 'tm-root', label: 'My Team Section' },
  { source: 'm-emp-help', target: 'hl-root', label: 'Help & Support' },
  { source: 'm-emp-notif', target: 'nf-root', label: 'Notifications' },
  { source: 'ot-pay', target: 'ad-acc', label: 'Accounts Sync' },
  { source: 'rb-acc', target: 'ad-acc', label: 'Accounts Sync' },
];

export function buildTaurusMasterDiagram(): DiagramDocument {
  const nodes: FlowNode[] = [];
  const edges: FlowEdge[] = [];
  const sections: FlowSection[] = [];

  // Pre-calculate each section's intrinsic dimensions so tiers can be horizontally centered
  const tierMetrics = TIERS.map((tier) =>
    tier.map((bp) => {
      let maxCol = 0;
      let maxRow = 0;
      for (const n of bp.nodes) {
        if (n.col > maxCol) maxCol = n.col;
        if (n.row > maxRow) maxRow = n.row;
      }
      const maxNodeW = 196;
      const maxNodeH = 54;
      const innerW = maxCol * COL_STEP + maxNodeW;
      const innerH = maxRow * ROW_STEP + maxNodeH;
      const width = innerW + SECTION_PAD_X * 2;
      const height = innerH + SECTION_PAD_TOP + SECTION_PAD_BOTTOM;
      return { bp, width, height };
    })
  );

  const tierTotalWidths = tierMetrics.map((tier) =>
    tier.reduce((acc, item, i) => acc + item.width + (i > 0 ? SECTION_GAP_X : 0), 0)
  );
  const widestTier = Math.max(...tierTotalWidths);

  let currentY = 60;
  let edgeCounter = 1;

  tierMetrics.forEach((tier, tierIdx) => {
    const tierWidth = tierTotalWidths[tierIdx];
    let currentX = Math.round((widestTier - tierWidth) / 2) + 80;
    let tierMaxHeight = 0;

    for (const { bp, width, height } of tier) {
      sections.push({
        id: bp.id,
        title: bp.title,
        subtitle: bp.subtitle,
        x: currentX,
        y: currentY,
        width,
        height,
      });

      for (const spec of bp.nodes) {
        const kind: NodeKind = spec.kind ?? 'screen';
        const dims = getDefaultNodeDimensions(kind);
        nodes.push({
          id: spec.id,
          title: spec.title,
          subtitle: spec.subtitle,
          notes: spec.notes,
          kind,
          sectionId: bp.id,
          x: currentX + SECTION_PAD_X + spec.col * COL_STEP,
          y: currentY + SECTION_PAD_TOP + spec.row * ROW_STEP,
          width: dims.width,
          height: dims.height,
        });
      }

      for (const e of bp.edges) {
        edges.push({
          id: `e-${edgeCounter++}`,
          source: e.source,
          target: e.target,
          label: e.label,
          dashed: e.dashed,
          sourceSide: e.sourceSide,
          targetSide: e.targetSide,
        });
      }

      currentX += width + SECTION_GAP_X;
      if (height > tierMaxHeight) tierMaxHeight = height;
    }

    currentY += tierMaxHeight + TIER_GAP_Y;
  });

  for (const ce of CROSS_FLOW_EDGES) {
    edges.push({
      id: `e-cross-${edgeCounter++}`,
      source: ce.source,
      target: ce.target,
      label: ce.label,
      dashed: true,
      crossFlow: true,
    });
  }

  const timestamp = '2026-11-30T10:05:00.000Z';
  return {
    id: 'taurus-master-architecture',
    name: 'Taurus — Unified Architecture',
    description:
      'Compiled role-based information architecture & user flows across Employee, Manager, Operational Modules, and Admin Portal.',
    createdAt: timestamp,
    updatedAt: timestamp,
    nodes,
    edges,
    sections,
  };
}
