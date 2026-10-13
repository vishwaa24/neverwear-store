import { Queue } from "bullmq";
import { queueConnection } from "./redis";

export type NotifyTemplate = "order_confirmed" | "order_shipped" | "order_delivered";
const defaults = { attempts: 5, backoff: { type: "exponential" as const, delay: 10_000 }, removeOnComplete: 1000, removeOnFail: 5000 };

let notifyQ: Queue | null = null, shipQ: Queue | null = null;
const notifications = () => (notifyQ ??= new Queue("notifications", { connection: queueConnection(), defaultJobOptions: defaults }));
const shipping = () => (shipQ ??= new Queue("shipping", { connection: queueConnection(), defaultJobOptions: defaults }));

/** jobId makes enqueue idempotent: the same order+template can only be queued once. */
export async function enqueueNotification(orderId: string, template: NotifyTemplate) {
  await notifications().add("send", { orderId, template }, { jobId: `${orderId}__${template}` });
}
export async function enqueueShipment(orderId: string) {
  await shipping().add("create", { orderId }, { jobId: `${orderId}__ship` });
}
