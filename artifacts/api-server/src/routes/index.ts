import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import adminRouter from "./admin";
import adminStudentsRouter from "./adminStudents";
import adminNotificationsRouter from "./adminNotifications";
import adminLogsRouter from "./adminLogs";
import adminControlRouter from "./adminControl";
import adminAnalyticsRouter from "./adminAnalytics";
import professorRouter from "./professor";
import studentRouter from "./student";
import uploadRouter from "./upload";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(adminRouter);
router.use(adminStudentsRouter);
router.use(adminNotificationsRouter);
router.use(adminLogsRouter);
router.use(adminControlRouter);
router.use(adminAnalyticsRouter);
router.use(professorRouter);
router.use(studentRouter);
router.use(uploadRouter);

export default router;
