import { Router, type IRouter } from "express";
import healthRouter from "./health";
import classificationsRouter from "./classifications";

const router: IRouter = Router();

router.use(healthRouter);
router.use(classificationsRouter);

export default router;
