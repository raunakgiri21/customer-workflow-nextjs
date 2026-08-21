import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import bcrypt from "bcrypt";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});

const prisma = new PrismaClient({ adapter });

async function main() {
  /*
   * Clear existing data
   */
  await prisma.activity.deleteMany();
  await prisma.workItem.deleteMany();
  await prisma.sync.deleteMany();
  await prisma.application.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.user.deleteMany();
  await prisma.team.deleteMany();

  const password = await bcrypt.hash("Password@123", 10);

  /*
   * Teams
   */
  const team1 = await prisma.team.create({
    data: {
      name: "Team 1",
    },
  });

  const team2 = await prisma.team.create({
    data: {
      name: "Team 2",
    },
  });

  /*
   * Admin
   */
  const admin = await prisma.user.create({
    data: {
      name: "Admin",
      email: "admin@test.com",
      password,
      role: "ADMIN",
    },
  });

  /*
   * Team 1
   *
   * 1 Manager
   * 3 Executives
   */
  const manager1 = await prisma.user.create({
    data: {
      name: "mg-1-01",
      email: "mg-1-01@test.com",
      password,
      role: "MANAGER",
      teamId: team1.id,
    },
  });

  const executive1 = await prisma.user.create({
    data: {
      name: "ex-1-01",
      email: "ex-1-01@test.com",
      password,
      role: "EXECUTIVE",
      teamId: team1.id,
    },
  });

  const executive2 = await prisma.user.create({
    data: {
      name: "ex-1-02",
      email: "ex-1-02@test.com",
      password,
      role: "EXECUTIVE",
      teamId: team1.id,
    },
  });


  /*
   * Team 2
   *
   * 2 Managers
   * 3 Executives
   */
  const manager2 = await prisma.user.create({
    data: {
      name: "mg-2-01",
      email: "mg-2-01@test.com",
      password,
      role: "MANAGER",
      teamId: team2.id,
    },
  });

  const manager3 = await prisma.user.create({
    data: {
      name: "mg-2-02",
      email: "mg-2-02@test.com",
      password,
      role: "MANAGER",
      teamId: team2.id,
    },
  });

  const executive4 = await prisma.user.create({
    data: {
      name: "ex-2-01",
      email: "ex-2-01@test.com",
      password,
      role: "EXECUTIVE",
      teamId: team2.id,
    },
  });

  const executive5 = await prisma.user.create({
    data: {
      name: "ex-2-02",
      email: "ex-2-02@test.com",
      password,
      role: "EXECUTIVE",
      teamId: team2.id,
    },
  });

  /*
   * Customers
   */
  const customer1 = await prisma.customer.create({
    data: {
      firstName: "John",
      lastName: "Doe",
      email: "john@example.com",
      phone: "9876543210",
    },
  });

  const customer2 = await prisma.customer.create({
    data: {
      firstName: "Sarah",
      lastName: "Smith",
      email: "sarah@example.com",
      phone: "9876543211",
    },
  });

  const customer3 = await prisma.customer.create({
    data: {
      firstName: "Michael",
      lastName: "Brown",
      email: "michael@example.com",
      phone: "9876543212",
    },
  });

  const customer4 = await prisma.customer.create({
    data: {
      firstName: "Emily",
      lastName: "Wilson",
      email: "emily@example.com",
      phone: "9876543213",
    },
  });

  /*
   * Applications
   *
   * Team 1
   */
  const app1 = await prisma.application.create({
    data: {
      reference: "APP-1001",
      title: "Home Loan Application",
      description: "Customer applying for a home loan.",
      status: "IN_PROGRESS",
      priority: "HIGH",
      customerId: customer1.id,
      assignedToId: executive1.id,
    },
  });

  const app2 = await prisma.application.create({
    data: {
      reference: "APP-1002",
      title: "Personal Loan Application",
      description: "Personal loan application.",
      status: "WAITING_FOR_INFORMATION",
      priority: "MEDIUM",
      customerId: customer2.id,
      assignedToId: executive2.id,
    },
  });

  /*
   * Team 2
   */
  const app3 = await prisma.application.create({
    data: {
      reference: "APP-1003",
      title: "Business Loan Application",
      description: "Business loan application.",
      status: "NEW",
      priority: "LOW",
      customerId: customer3.id,
      assignedToId: executive4.id,
    },
  });

  const app4 = await prisma.application.create({
    data: {
      reference: "APP-1004",
      title: "Education Loan Application",
      description: "Customer applying for an education loan.",
      status: "UNDER_REVIEW",
      priority: "MEDIUM",
      customerId: customer4.id,
      assignedToId: executive5.id,
    },
  });

  /*
   * Work Items
   */
  await prisma.workItem.createMany({
    data: [
      {
        applicationId: app1.id,
        title: "Verify customer documents",
        status: "COMPLETED",
        assignedToId: executive1.id,
        completedAt: new Date(),
      },
      {
        applicationId: app1.id,
        title: "Perform credit verification",
        status: "IN_PROGRESS",
        assignedToId: executive1.id,
      },
      {
        applicationId: app2.id,
        title: "Request additional information",
        status: "TODO",
        assignedToId: executive2.id,
      },
      {
        applicationId: app3.id,
        title: "Review business documents",
        status: "TODO",
        assignedToId: executive4.id,
      },
      {
        applicationId: app4.id,
        title: "Verify education documents",
        status: "IN_PROGRESS",
        assignedToId: executive5.id,
      },
    ],
  });

  /*
   * Activity history
   */
  await prisma.activity.createMany({
    data: [
      {
        applicationId: app1.id,
        performedById: admin.id,
        type: "APPLICATION_CREATED",
        description: "Application APP-1001 was created",
      },
      {
        applicationId: app1.id,
        performedById: manager1.id,
        type: "APPLICATION_ASSIGNED",
        description: "Application APP-1001 was assigned to ex-1-01",
      },
      {
        applicationId: app1.id,
        performedById: executive1.id,
        type: "STATUS_CHANGED",
        description: "Application moved to In Progress",
      },

      {
        applicationId: app2.id,
        performedById: admin.id,
        type: "APPLICATION_CREATED",
        description: "Application APP-1002 was created",
      },
      {
        applicationId: app2.id,
        performedById: manager1.id,
        type: "APPLICATION_ASSIGNED",
        description: "Application APP-1002 was assigned to ex-1-02",
      },

      {
        applicationId: app3.id,
        performedById: admin.id,
        type: "APPLICATION_CREATED",
        description: "Application APP-1003 was created",
      },
      {
        applicationId: app3.id,
        performedById: manager2.id,
        type: "APPLICATION_ASSIGNED",
        description: "Application APP-1003 was assigned to ex-2-01",
      },

      {
        applicationId: app4.id,
        performedById: admin.id,
        type: "APPLICATION_CREATED",
        description: "Application APP-1004 was created",
      },
      {
        applicationId: app4.id,
        performedById: manager3.id,
        type: "APPLICATION_ASSIGNED",
        description: "Application APP-1004 was assigned to ex-2-02",
      },
    ],
  });

  console.log("Database seeded successfully");
  console.log("");
  console.log("Login credentials:");
  console.log("------------------");
  console.log("Admin:");
  console.log("  admin@test.com");
  console.log("");
  console.log("Team 1:");
  console.log("  mg-1-01@test.com");
  console.log("  ex-1-01@test.com");
  console.log("  ex-1-02@test.com");
  console.log("  ex-1-03@test.com");
  console.log("");
  console.log("Team 2:");
  console.log("  mg-2-01@test.com");
  console.log("  mg-2-02@test.com");
  console.log("  ex-2-01@test.com");
  console.log("  ex-2-02@test.com");
  console.log("  ex-2-03@test.com");
  console.log("");
  console.log("Password for all users: Password@123");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
