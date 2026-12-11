DISCOVERY_RULES = [
    {
        "id": "CRM_API_ACCESS",
        "title": "Salesforce API Access",
        "category": "Integration",
        "severity": 3,
        "triggers": ["salesforce"],
        "resolution_terms": [
            "api access is enabled",
            "api access is available"
        ],
        "blocker_terms": [
            "does not include api access",
            "api access is disabled",
            "api access is not available"
        ],
        "question": (
            "Does your Salesforce plan include API access?"
        ),
        "impact": (
            "The CRM integration may not be feasible "
            "without API access."
        )
    },
    {
        "id": "WHATSAPP_PRIVACY",
        "title": "Customer Data Privacy",
        "category": "Security and Privacy",
        "severity": 3,
        "triggers": ["whatsapp"],
        "resolution_terms": [
            "consent is collected",
            "users provide consent"
        ],
        "blocker_terms": [
            "consent is not collected"
        ],
        "question": (
            "How is customer consent collected and managed?"
        ),
        "impact": (
            "Customer data may be processed without "
            "adequate privacy controls."
        )
    },
    {
        "id": "AI_HUMAN_HANDOFF",
        "title": "Human Escalation",
        "category": "AI Safety",
        "severity": 3,
        "triggers": [
            "ai agent",
            "automate customer service",
            "chatbot"
        ],
        "resolution_terms": [
            "escalate to a human when",
            "transfer to a human when"
        ],
        "blocker_terms": [
            "no human escalation"
        ],
        "question": (
            "When should the AI agent escalate "
            "a conversation to a human?"
        ),
        "impact": (
            "Sensitive customer requests may be "
            "handled incorrectly."
        )
    },
    {
        "id": "SUCCESS_METRICS",
        "title": "Business Success Metrics",
        "category": "Business Value",
        "severity": 2,
        "triggers": [
            "automate",
            "automation",
            "ai agent"
        ],
        "resolution_terms": [
            "success is measured by",
            "target resolution rate is",
            "target conversion rate is"
        ],
        "blocker_terms": [],
        "question": (
            "Which KPIs and target values define success?"
        ),
        "impact": (
            "The business value cannot be "
            "measured reliably."
        )
    },
    {
        "id": "TRAFFIC_VOLUME",
        "title": "Expected Traffic",
        "category": "Architecture",
        "severity": 2,
        "triggers": [
            "customer service",
            "whatsapp",
            "ai agent"
        ],
        "resolution_terms": [
            "messages per month",
            "messages per day",
            "requests per second"
        ],
        "blocker_terms": [],
        "question": (
            "What is the expected traffic volume "
            "and peak concurrency?"
        ),
        "impact": (
            "Infrastructure sizing and costs "
            "remain uncertain."
        )
    },
    {
        "id": "PRODUCT_DATA_SOURCE",
        "title": "Product Data Source",
        "category": "Data Integration",
        "severity": 2,
        "triggers": [
            "product inquiries",
            "product catalog",
            "product information"
        ],
        "resolution_terms": [
            "product catalog is stored in",
            "product data comes from",
            "product api is available"
        ],
        "blocker_terms": [],
        "question": (
            "Where is the product catalog stored "
            "and how can the agent access it?"
        ),
        "impact": (
            "The agent may provide inaccurate "
            "product information."
        )
    },
    {
        "id": "ORDER_DATA_SOURCE",
        "title": "Order Tracking Integration",
        "category": "Data Integration",
        "severity": 2,
        "triggers": [
            "track orders",
            "order tracking",
            "order status"
        ],
        "resolution_terms": [
            "order tracking api is available",
            "orders are stored in",
            "order data comes from"
        ],
        "blocker_terms": [],
        "question": (
            "Which system manages orders and "
            "provides real-time order status?"
        ),
        "impact": (
            "The order tracking requirement "
            "may not be implementable."
        )
    },
    {
        "id": "AI_EVALUATION",
        "title": "AI Evaluation Criteria",
        "category": "AI Quality",
        "severity": 2,
        "triggers": [
            "ai agent",
            "chatbot",
            "automate customer service"
        ],
        "resolution_terms": [
            "evaluation dataset is",
            "accuracy threshold is",
            "acceptance criteria are"
        ],
        "blocker_terms": [],
        "question": (
            "How will the accuracy and reliability "
            "of the AI agent be evaluated?"
        ),
        "impact": (
            "The solution may enter production "
            "without measurable quality criteria."
        )
    }
]
