/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
/**
 * Public-facing user profile information,
 * including credit balance.
 */
export type UserProfile = {
    id: string;
    email: string;
    silver_credits_available: number;
    silver_credits_pending: number;
    gold_credits?: number;
};

