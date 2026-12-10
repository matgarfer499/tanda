import { createFileRoute } from "@tanstack/react-router";
import { WeekScreen } from "@/features/week/week";

export const Route = createFileRoute("/_tabs/semana")({ component: WeekScreen });
