/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class PartnersService {
    /**
     * Partner Callback
     * Receives the finished result.
     * Includes FORENSIC LOGGING to debug signature mismatches.
     * @param jobId
     * @returns any Successful Response
     * @throws ApiError
     */
    public static partnerCallbackApiCallbacksJobIdPost(
        jobId: string,
    ): CancelablePromise<any> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/callbacks/{job_id}',
            path: {
                'job_id': jobId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
}
