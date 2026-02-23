import type { Response } from 'express';

export interface ApiSuccessResponse<T> {
    success: true;
    data: T;
}

export interface ApiErrorResponse {
    success: false;
    error: {
        code: string;
        message: string;
    };
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

export const sendSuccess = <T>(res: Response, data: T, statusCode = 200): void => {
    const response: ApiSuccessResponse<T> = {
        success: true,
        data,
    };
    res.status(statusCode).json(response);
};

export const sendError = (
    res: Response,
    code: string,
    message: string,
    statusCode = 500,
): void => {
    const response: ApiErrorResponse = {
        success: false,
        error: { code, message },
    };
    res.status(statusCode).json(response);
};
