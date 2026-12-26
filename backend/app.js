import "./src/config/env.js"; // must be first

import express from "express";
import cors from 'cors';
import { Router } from 'express';

import mountAiLab from "./src/shared/ai-lab.js";
import cookies from "./src/modules/account/cookie.route.js";
import linkedin from "./src/modules/platform/linkedin/linkedin.route.js"
import auth from "./src/modules/auth/auth.route.js"
import role from "./src/modules/role/role.route.js"
import user from "./src/modules/user/user.route.js"
import permission from "./src/modules/permission/permission.route.js"
import module from "./src/modules/module/module.route.js"
import menu from "./src/modules/menu/menu.route.js"
import jobAccount from "./src/modules/account/account.route.js"
import jobPosting from "./src/modules/job-post/job-post.router.js"
import jobSourcing from './src/modules/job-source/job-source.router.js'
import job from "./src/modules/job/job.route.js"
import applicant from "./src/modules/applicant/applicant.route.js"
import candidatePipeline from "./src/modules/candidate-pipeline/candidate-pipeline.route.js"
import assessment from "./src/modules/assessment/assessment.route.js"
import participant from "./src/modules/assessment/participant/participant.route.js"
import question from "./src/modules/assessment/question/question.route.js"
import assessmentAnswer from "./src/modules/assessment/assessment-answer/assessment-answer.route.js"
import assessmentScore from "./src/modules/assessment/assessment-score/assessment-score.route.js"
import session from "./src/modules/assessment/session/session.route.js"
import externalAssessment from "./src/modules/assessment/external/external.route.js"
import assessmentBatteryResult from "./src/modules/assessment/assessment-battery-result/assessment-battery-result.route.js"
import assessmentAI from "./src/modules/assessment/assessment-ai/assessment-ai.route.js"
import sourcing from "./src/modules/sourcing/sourcing.route.js"
import jobStage from "./src/modules/stages/job-stage/job-stage.route.js"
import stageCategory from "./src/modules/stages/stage-category/stage-category.route.js"
import templateStage from "./src/modules/stages/template-stage/template-stage.route.js"
import automationSetting from "./src/modules/automation-setting/automation.route.js"
import screening from "./src/modules/screening/screening.route.js"
import company from "./src/modules/company/company.route.js"
import appRoute from "./src/modules/app/app.route.js"
import changelog from "./src/modules/changelog/changelog.route.js";
import requireApp from "./src/shared/middleware/require-app.middleware.js";
import companyUsage from "./src/modules/company-usage/company-usage.route.js"
import setting from "./src/modules/setting/setting.route.js"
import portalAssessment from "./src/modules/portal-assessment/portal-assessment.route.js"
import portalQa from "./src/modules/portal-qa/portal-qa.route.js"
import interview from "./src/modules/interview/interview.route.js"
import backgroundCheck from "./src/modules/background-check/background-check.route.js"
import portalBg from "./src/modules/portal-bg/portal-bg.route.js"
import offer from "./src/modules/offer/offer.route.js"
import onboarding from "./src/modules/onboarding/onboarding.route.js"
import onboardingLms from "./src/modules/onboarding-lms/onboarding-lms.route.js"
import portalOffer from "./src/modules/portal-offer/portal-offer.route.js"
import offerTemplate from "./src/modules/offer-template/offer-template.route.js"
import interviewPack from "./src/modules/interview-pack/interview-pack.route.js"
import portalInterview from "./src/modules/portal-interview/portal-interview.route.js"
import offerPack from "./src/modules/offer-pack/offer-pack.route.js";
import portalContract from "./src/modules/portal-contract/portal-contract.route.js";
import emailTemplate from "./src/modules/email-template/email-template.route.js";
import portalOnboarding from "./src/modules/portal-onboarding/portal-onboarding.route.js";
import portalCareers from "./src/modules/portal-careers/portal-careers.route.js";
import onboardingAssessmentResult from "./src/modules/onboarding assessment/onboarding-assessment-result.route.js";
import onboardingQuestion from "./src/modules/onboarding assessment/question/onboarding-question.route.js";
import chatBotSource from "./src/modules/chat-bot/source/source.route.js";
import chatBotConversation from "./src/modules/chat-bot/conversation/conversation.route.js";
import chatBotMessage from "./src/modules/chat-bot/message/message.route.js";
import form from "./src/modules/application-form/form.route.js";
import employee from './src/modules/employee/employee.route.js';
import peopleSetting from './src/modules/people-setting/people-setting.route.js';
import reminder from './src/modules/reminder/reminder.route.js';
import employeeImport from './src/modules/employee-import/employee-import.route.js';
import attendance from './src/modules/attendance/attendance.route.js';
import attendanceRekap from './src/modules/attendance-rekap/attendance-rekap.route.js';
import attendanceSetting from './src/modules/attendance-setting/attendance-setting.route.js';
import attendanceEvent from './src/modules/attendance-event/attendance-event.route.js';
import attendanceImport from './src/modules/attendance-import/attendance-import.route.js';
import leave from './src/modules/leave/leave.route.js';
import portalLeave from './src/modules/portal-leave/portal-leave.route.js';
import policy from './src/modules/policy/policy.route.js';
import policyChat from './src/modules/policy-chat/policy-chat.route.js';


const app = express();
const api = Router();

app.use(express.json());

app.set('etag', false);
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map(o => o.trim())
  : null; // null = allow all in dev (no credentials restriction)

app.use(cors({
  origin: allowedOrigins
    ? (origin, cb) => {
        // Allow requests with no origin (curl, Postman, server-to-server)
        if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
        cb(new Error(`CORS: origin ${origin} not allowed`));
      }
    : true, // dev fallback — reflects request origin, works with credentials
  credentials: true,
  // Lets the frontend read the server-chosen filename on file downloads.
  exposedHeaders: ['Content-Disposition'],
}));

// Route groups that belong to Smart Recruitment are closed when the
// caller's company is not granted the app. Shared routes (auth, user, role,
// permission, module, menu, company, app, company-usage, setting) and the
// tokenless candidate portals are left open.
const smartRecruitment = requireApp('smart-recruitment');
mountAiLab(api);

api.use("/auth", auth);
api.use("/cookies", smartRecruitment, cookies);
api.use("/linkedin", smartRecruitment, linkedin);
api.use("/role", role);
api.use("/user", user);
api.use("/permission", permission);
api.use("/module", module);
api.use("/menu", menu);
api.use("/account", smartRecruitment, jobAccount);
api.use("/job-posting", smartRecruitment, jobPosting);
api.use("/job-sourcing", smartRecruitment, jobSourcing);
api.use("/job", smartRecruitment, job);
api.use("/applicant", smartRecruitment, applicant);
api.use("/candidate-pipeline", smartRecruitment, candidatePipeline);
api.use("/sourcing", smartRecruitment, sourcing);
api.use("/pipeline", smartRecruitment, jobStage);
api.use("/stage-category", smartRecruitment, stageCategory);
api.use("/template-stage", smartRecruitment, templateStage);
api.use("/automation-setting", smartRecruitment, automationSetting);
api.use("/screening", smartRecruitment, screening);
api.use("/company", company);
api.use("/app", appRoute);
api.use("/changelog", changelog);
api.use("/company-usage", companyUsage);
api.use("/setting", setting);
api.use("/assessment", smartRecruitment, assessment);
api.use("/participant", smartRecruitment, participant);
api.use("/question", smartRecruitment, question);
api.use("/assessment-answer", smartRecruitment, assessmentAnswer);
api.use("/assessment-score", smartRecruitment, assessmentScore);
api.use("/session", smartRecruitment, session);
api.use("/external-assessment", smartRecruitment, externalAssessment);
api.use("/assessment-battery-result", smartRecruitment, assessmentBatteryResult);
api.use("/assessment-ai", smartRecruitment, assessmentAI);
api.use("/portal-assessment", portalAssessment);
api.use("/portal-qa", portalQa);
api.use("/interview", smartRecruitment, interview);
api.use("/background-check", smartRecruitment, backgroundCheck);
api.use("/portal-bg-consent", portalBg);
api.use("/offer", smartRecruitment, offer);
api.use("/onboarding", smartRecruitment, onboarding);
api.use("/onboarding-lms", smartRecruitment, onboardingLms);
api.use("/portal-offer", portalOffer);
api.use("/offer-template", smartRecruitment, offerTemplate);
api.use("/interview-pack", smartRecruitment, interviewPack);
api.use("/portal-interview", portalInterview);
api.use("/offer-pack", smartRecruitment, offerPack);
api.use("/portal-contract", portalContract);
api.use("/email-template", smartRecruitment, emailTemplate);
api.use("/portal-onboarding", portalOnboarding);
api.use("/portal-careers", portalCareers);
api.use("/onboarding-assessment-result", smartRecruitment, onboardingAssessmentResult);
api.use("/onboarding-question", smartRecruitment, onboardingQuestion);
api.use("/chat-bot/source", smartRecruitment, chatBotSource);
api.use("/chat-bot/conversation", smartRecruitment, chatBotConversation);
api.use("/chat-bot/message", smartRecruitment, chatBotMessage);
api.use("/form", smartRecruitment, form);
api.use('/people-hub/employee', employee);
api.use('/people-hub/setting', peopleSetting);
api.use('/people-hub/reminder', reminder);
api.use('/people-hub/employee-import', employeeImport);
api.use('/attendance-intelligence/attendance', attendance);
api.use('/attendance-intelligence/attendance-rekap', attendanceRekap);
api.use('/attendance-intelligence/attendance-setting', attendanceSetting);
api.use('/attendance-intelligence/attendance-event', attendanceEvent);
api.use('/attendance-intelligence/attendance-import', attendanceImport);
api.use('/attendance-intelligence/leave', leave);
api.use('/portal-leave', portalLeave);
api.use('/ask-hr/policy', policy);
api.use('/ask-hr/chat', policyChat);

app.use(["/api", "/portal/api"], api);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server is listening on port: ${PORT}`);
});