import { BatchWriteCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { z } from "zod";
import { dynamoClient } from "../../libs/dynamoClient";
import { response } from "../utils/response";

const schemaNameAndDigits = z.object({
	name: z.string().min(2).max(100),
	cpf3Digits: z.string().length(3),
});

//type schemaNameAndDigits = z.infer<typeof schemaNameAndDigits>;

export async function handler(event: APIGatewayProxyEventV2) {
	try {
		const { name, cpf3Digits } = schemaNameAndDigits.parse(
			event.pathParameters ?? {},
		);

		const { Items } = await dynamoClient.send(
			new QueryCommand({
				TableName: "PontosTable",
				KeyConditionExpression: "PK = :pk",
				ExpressionAttributeValues: {
					":pk": `${name}#${cpf3Digits}`,
				},
			}),
		);

		if (!Items?.length) {
			return response(404, {
				error: "NOT_FOUND",
				message: "No records found",
			});
		}

		for (let i = 0; i < Items.length; i += 25) {
			const chunk = Items.slice(i, i + 25);

			let requestItems = {
				PontosTable: chunk.map((item) => ({
					DeleteRequest: {
						Key: {
							PK: item.PK,
							SK: item.SK,
						},
					},
				})),
			};

			do {
				const result = await dynamoClient.send(
					new BatchWriteCommand({
						RequestItems: requestItems,
					}),
				);

				requestItems = (result.UnprocessedItems as typeof requestItems) ?? {};
			} while (Object.keys(requestItems).length);
		}

		return response(200, { message: "Record deleted successfully" });
	} catch (error) {
		if (error instanceof z.ZodError) {
			return response(400, {
				error: "VALIDATION_ERROR",
				message: error.issues.map((issue) => issue.message),
			});
		} else {
			return response(500, {
				error: "INTERNAL_SERVER_ERROR",
				message: "An unexpected error occurred",
				details: error,
			});
		}
	}
}
