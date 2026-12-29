/** External OAuth account linked to the user. */
export interface LinkedAccount {
	id: string;
	providerId: string;
	accountId: string;
	userId: string;
	createdAt: Date;
	updatedAt: Date;
	scopes?: string[] | null;
}
