import { PutCommand } from "@aws-sdk/lib-dynamodb";
import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { dynamoClient } from "../../libs/dynamoClient";
import { lambdaBodyParser } from "../utils/lambdaBodyParser";
import { response } from "../utils/response";

export async function handler(event: APIGatewayProxyEventV2) {
	try {
		const QUINZE_DIAS_EM_SEGUNDOS = 15 * 24 * 60 * 60;
		const agoraEmSegundos = Math.floor(Date.now() / 1000);

		const data = lambdaBodyParser(event.body);

		function toTimestamp(date: string, time: string): number {
			const [day, month, year] = date.split("/").map(Number);
			const [hour, minute] = time.split(":").map(Number);

			return new Date(year, month - 1, day, hour, minute).getTime();
		}

		const timestamp = toTimestamp(data.date, data.time);

		const command = new PutCommand({
			TableName: "PontosTable",
			Item: {
				PK: `${data.name}#${data.cpf3Digits}`,
				SK: `${data.date}#${data.time}`,
				GSI1PK: `${data.name}#${data.cpf3Digits}`,
				GSI1SK: timestamp,
				name: data.name,
				cpf3Digits: data.cpf3Digits,
				date: data.date,
				weekDay: new Date(timestamp).toLocaleDateString("pt-BR", {
					weekday: "short",
				}),
				time: data.time,
				expireAt: agoraEmSegundos + QUINZE_DIAS_EM_SEGUNDOS, // Expire in 15 days (in seconds)
			},
		});

		const result = await dynamoClient.send(command);

		return response(201, result);
	} catch (error) {
		if (error) {
			return response(400, { error });
		} else {
			console.log(error);
		}
	}
}
