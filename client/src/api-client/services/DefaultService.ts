/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { AdminCreditRequest } from '../models/AdminCreditRequest';
import type { AdminCreditResponse } from '../models/AdminCreditResponse';
import type { JobStatusResponse } from '../models/JobStatusResponse';
import type { LeadProfilerRequest } from '../models/LeadProfilerRequest';
import type { MarketPlaceResponse } from '../models/MarketPlaceResponse';
import type { TaskRequest } from '../models/TaskRequest';
import type { TaskResponse } from '../models/TaskResponse';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class DefaultService {
    /**
     * Run Test Task
     * Enqueues a simple test task.
     * Does not wait for the task to finish.
     * @param requestBody
     * @returns TaskResponse Successful Response
     * @throws ApiError
     */
    public static runTestTaskTestTaskPost(
        requestBody: TaskRequest,
    ): CancelablePromise<TaskResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/test-task',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Get Job Status
     * Fetches the status and result of a Celery task.
     * @param jobId
     * @returns JobStatusResponse Successful Response
     * @throws ApiError
     */
    public static getJobStatusApiJobStatusJobIdGet(
        jobId: string,
    ): CancelablePromise<JobStatusResponse> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/api/job/status/{job_id}',
            path: {
                'job_id': jobId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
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
     * Run Lead Profiler
     * Runs the Lead Profiler app.
     * 1. Authenticates the user.
     * 2. Atomically reserves credits.
     * 3. Enqueues the job.
     * 4. Returns a job_id.
     * @param requestBody
     * @returns TaskResponse Successful Response
     * @throws ApiError
     */
    public static runLeadProfilerAppsLeadProfilerRunPost(
        requestBody: LeadProfilerRequest,
    ): CancelablePromise<TaskResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/apps/lead-profiler/run',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Get Marketplace
     * Fetches the list of all available apps and the user's
     * personal app entitlements.
     * @returns MarketPlaceResponse Successful Response
     * @throws ApiError
     */
    public static getMarketplaceAppsMarketPlaceGet(): CancelablePromise<MarketPlaceResponse> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/apps/MarketPlace',
        });
    }
}
