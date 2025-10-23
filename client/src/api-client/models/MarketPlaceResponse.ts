/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { AppDetails } from './AppDetails';
/**
 * The complete response for the /apps/MarketPlace endpoint.
 */
export type MarketPlaceResponse = {
    all_apps: Array<AppDetails>;
    user_entitlements: Array<string>;
};

