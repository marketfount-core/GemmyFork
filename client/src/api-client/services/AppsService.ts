/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { JobStatusResponse } from '../models/JobStatusResponse';
import type { LeadProfilerRequest } from '../models/LeadProfilerRequest';
import type { MarketPlaceResponse } from '../models/MarketPlaceResponse';
import type { TaskRequest } from '../models/TaskRequest';
import type { TaskResponse } from '../models/TaskResponse';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class AppsService {
    /**
     * Get Marketplace
     * Fetches the list of all available apps and the user's entitlements.
     * @returns MarketPlaceResponse Successful Response
     * @throws ApiError
     */
    public static getMarketplaceAppsMarketPlaceGet(): CancelablePromise<MarketPlaceResponse> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/apps/MarketPlace',
        });
    }
    /**
     * Run Lead Profiler
     * Runs the Lead Profiler app. Checks credits, reserves them, and enqueues the task.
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
     * Cancel Job
     * Cancels a running or queued job and refunds credits.
     * @param jobId
     * @returns JobStatusResponse Successful Response
     * @throws ApiError
     */
    public static cancelJobApiJobsJobIdCancelPost(
        jobId: string,
    ): CancelablePromise<JobStatusResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/api/jobs/{job_id}/cancel',
            path: {
                'job_id': jobId,
            },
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
     * Run Test Task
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
}
