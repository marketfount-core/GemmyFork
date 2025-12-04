/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { AdminCreditRequest } from '../models/AdminCreditRequest';
import type { AdminCreditResponse } from '../models/AdminCreditResponse';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class AdminService {
    /**
     * Add Credits To User
     * (DEV ONLY) Adds credits to a user's available balance.
     * @param requestBody
     * @returns AdminCreditResponse Successful Response
     * @throws ApiError
     */
    public static addCreditsToUserAdminAddCreditsPost(
        requestBody: AdminCreditRequest,
    ): CancelablePromise<AdminCreditResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/admin/add-credits',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Reset Pending Credits
     * @param email
     * @returns any Successful Response
     * @throws ApiError
     */
    public static resetPendingCreditsAdminResetPendingPost(
        email: string,
    ): CancelablePromise<any> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/admin/reset-pending',
            query: {
                'email': email,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
}
