export const typeDefs = `#graphql
  type ApiResponse {
    status: Int!
    message: String!
  }

  type User {
    id: ID!
    email: String!
    emailVerifiedAt: String
    createdAt: String
  }

  type Post {
    id: ID!
    title: String!
    content: String
    image: String
    authorId: String!
    createdAt: String!
    updatedAt: String!
  }

  type PostList {
    posts: [Post!]!
    count: Int!
    page: Int!
    limit: Int!
    totalPages: Int!
    source: String!
  }

  type SinglePost {
    post: Post!
    source: String!
  }

  type AuthPayload {
    user: User!
    accessToken: String!
  }

  type AccessTokenPayload {
    accessToken: String!
  }

  input RegisterInput {
    email: String!
    password: String!
  }

  input LoginInput {
    email: String!
    password: String!
  }

  input VerifyEmailInput {
    token: String!
  }

  input ForgotPasswordInput {
    email: String!
  }

  input ResetPasswordInput {
    token: String!
    password: String!
  }

  input CreatePostInput {
    title: String!
    content: String
    imageUrl: String
    imageBase64: String
  }

  input UpdatePostInput {
    title: String
    content: String
    imageUrl: String
    imageBase64: String
    removeImage: Boolean
  }

  type Query {
    listPosts(page: Int = 1, limit: Int = 10): PostList!
    post(id: ID!): SinglePost!
    users: [User!]!
    user(id: ID!): User
  }

  type Mutation {
    register(input: RegisterInput!): ApiResponse!
    login(input: LoginInput!): AuthPayload!
    refresh: AccessTokenPayload!
    logout: ApiResponse!
    verifyEmail(input: VerifyEmailInput!): ApiResponse!
    resendVerification(input: ForgotPasswordInput!): ApiResponse!
    forgotPassword(input: ForgotPasswordInput!): ApiResponse!
    resetPassword(input: ResetPasswordInput!): ApiResponse!

    createPost(input: CreatePostInput!): Post!
    updatePost(id: ID!, input: UpdatePostInput!): Post!
  }
`;
