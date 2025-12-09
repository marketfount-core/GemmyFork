/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
/**
 * Public-facing details for an app in the MarketPlace.
 * Based on blueprint section 5.1
 */
export type AppDetails = {
    id: string;
    name: string;
    description: string;
    silver_credits_per_run: number;
    version: string;
    min_client_version: string;
    ui_definition?: (Record<string, any> | null);
    price_gold?: number;
    partner_id?: (string | null);
};

