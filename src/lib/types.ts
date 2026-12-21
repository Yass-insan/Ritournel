import type { Mechanic } from "./program";

export interface Shop {
  id: string;
  slug: string;
  name: string;
  trade: string;
  address: string;
  logo_url: string | null;
  mechanic: Mechanic;
  goal: number;
  reward: string;
  welcome_gift: string;
  min_amount_cents: number;
  cashback_percent: number;
  min_interval_minutes: number;
  color_bg: string;
  color_fg: string;
  color_accent: string;
  plan: string;
  billing_interval: "month" | "year";
  subscription_status: "none" | "trialing" | "active" | "past_due" | "canceled" | "unpaid" | "incomplete";
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  trial_ends_at: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  suspended: boolean;
  created_at: string;
}

export interface Customer {
  id: string;
  shop_id: string;
  name: string;
  phone: string | null;
  email: string | null;
  birthday: string | null;
  note: string;
  consent_sms: boolean;
  consent_email: boolean;
  created_at: string;
}

export interface Card {
  id: string;
  shop_id: string;
  customer_id: string;
  public_token: string;
  stamps: number;
  points: number;
  cashback_cents: number;
  sessions_left: number;
  visits: number;
  rewards_redeemed: number;
  total_spent_cents: number;
  last_visit_at: string | null;
  created_at: string;
}

export const ACTIVE_STATUSES = ["trialing", "active", "past_due"] as const;
export const isShopActive = (s: Pick<Shop, "subscription_status" | "suspended">) =>
  !s.suspended && (ACTIVE_STATUSES as readonly string[]).includes(s.subscription_status);
