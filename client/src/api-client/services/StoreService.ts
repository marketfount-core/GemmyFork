/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class StoreService {
    /**
     * Purchase App
     * Unlocks a Premium App in exchange for Gold Credits.
     * @param appId
     * @returns any Successful Response
     * @throws ApiError
     */
    public static purchaseAppAppsAppIdPurchasePost(
        appId: string,
    ): CancelablePromise<any> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/apps/{app_id}/purchase',
            path: {
                'app_id': appId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
}
