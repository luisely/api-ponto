import { QueryCommand } from "@aws-sdk/lib-dynamodb";
import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { dynamoClient } from "../../libs/dynamoClient";
import { response } from "../utils/response";

export async function handler(event: APIGatewayProxyEventV2) {
	const { name, cpf3Digits } = event.pathParameters || {};

	const command = new QueryCommand({
		TableName: "PontosTable",
		KeyConditionExpression: "PK = :pk",
		ExpressionAttributeValues: {
			":pk": `${name}#${cpf3Digits}`,
		},
		ScanIndexForward: true,
		Limit: 60,
	});

	const { Items } = await dynamoClient.send(command);

	if (!Items || Items.length === 0) {
		return response(200, { message: "Sem registros encontrados" });
	}

	return response(200, { pontos: Items.map((item) => item) });
}
