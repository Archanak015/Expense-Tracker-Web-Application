pipeline {
    agent any

    environment {
        DOCKER_REGISTRY = 'ghcr.io/your-org'
        SERVER_IMAGE    = "${DOCKER_REGISTRY}/expense-tracker-server"
        CLIENT_IMAGE    = "${DOCKER_REGISTRY}/expense-tracker-client"
        IMAGE_TAG       = "${env.BUILD_NUMBER}"
        KUBE_NAMESPACE  = 'expense-tracker'
    }

    tools {
        nodejs 'NodeJS-22'
    }

    stages {
        stage('Checkout Repository') {
            steps {
                checkout scm
            }
        }

        stage('Install Dependencies') {
            parallel {
                stage('Server Dependencies') {
                    steps {
                        sh 'npm --prefix server ci'
                    }
                }
                stage('Client Dependencies') {
                    steps {
                        sh 'npm --prefix client ci'
                    }
                }
            }
        }

        stage('Lint & Test with Coverage') {
            parallel {
                stage('Server Lint & Tests') {
                    steps {
                        sh 'npm --prefix server run lint'
                        sh 'npm --prefix server test'
                    }
                    post {
                        always {
                            publishHTML(target: [
                                allowMissing: true,
                                alwaysLinkToLastBuild: true,
                                keepAll: true,
                                reportDir: 'server/coverage/lcov-report',
                                reportFiles: 'index.html',
                                reportName: 'Server Coverage Report'
                            ])
                        }
                    }
                }
                stage('Client Lint, Tests & Build') {
                    steps {
                        sh 'npm --prefix client run lint'
                        sh 'npm --prefix client test'
                        sh 'npm --prefix client run build'
                    }
                    post {
                        always {
                            publishHTML(target: [
                                allowMissing: true,
                                alwaysLinkToLastBuild: true,
                                keepAll: true,
                                reportDir: 'client/coverage',
                                reportFiles: 'index.html',
                                reportName: 'Client Coverage Report'
                            ])
                        }
                    }
                }
            }
        }

        stage('Docker Build') {
            steps {
                sh "docker build -t ${SERVER_IMAGE}:${IMAGE_TAG} -t ${SERVER_IMAGE}:latest ./server"
                sh "docker build -t ${CLIENT_IMAGE}:${IMAGE_TAG} -t ${CLIENT_IMAGE}:latest ./client"
            }
        }

        stage('Docker Push') {
            when {
                branch 'main'
            }
            steps {
                withCredentials([usernamePassword(credentialsId: 'docker-registry-creds', usernameVariable: 'REG_USER', passwordVariable: 'REG_PASS')]) {
                    sh 'echo "$REG_PASS" | docker login ghcr.io -u "$REG_USER" --password-stdin'
                    sh "docker push ${SERVER_IMAGE}:${IMAGE_TAG}"
                    sh "docker push ${SERVER_IMAGE}:latest"
                    sh "docker push ${CLIENT_IMAGE}:${IMAGE_TAG}"
                    sh "docker push ${CLIENT_IMAGE}:latest"
                }
            }
        }

        stage('Deploy to Kubernetes') {
            when {
                branch 'main'
            }
            steps {
                withKubeConfig([credentialsId: 'kubeconfig-prod']) {
                    sh "kubectl apply -f kubernetes/namespace.yaml"
                    sh "kubectl apply -f kubernetes/configmap.yaml"
                    sh "kubectl apply -f kubernetes/pvc.yaml"
                    sh "kubectl apply -f kubernetes/mongodb.yaml"
                    sh "kubectl apply -f kubernetes/server-deployment.yaml"
                    sh "kubectl apply -f kubernetes/client-deployment.yaml"
                    sh "kubectl apply -f kubernetes/ingress.yaml"
                    sh "kubectl apply -f kubernetes/hpa.yaml"
                    sh "kubectl -n ${KUBE_NAMESPACE} set image deployment/expense-server server=${SERVER_IMAGE}:${IMAGE_TAG}"
                    sh "kubectl -n ${KUBE_NAMESPACE} set image deployment/expense-client client=${CLIENT_IMAGE}:${IMAGE_TAG}"
                    sh "kubectl -n ${KUBE_NAMESPACE} rollout status deployment/expense-server --timeout=120s"
                    sh "kubectl -n ${KUBE_NAMESPACE} rollout status deployment/expense-client --timeout=120s"
                }
            }
        }
    }

    post {
        success {
            emailext(
                subject: "SUCCESS: Expense Tracker Build #${env.BUILD_NUMBER}",
                body: "Build #${env.BUILD_NUMBER} succeeded and passed all tests and deployment checks.\nURL: ${env.BUILD_URL}",
                to: 'devops@expensetracker.dev'
            )
        }
        failure {
            emailext(
                subject: "FAILED: Expense Tracker Build #${env.BUILD_NUMBER}",
                body: "Build #${env.BUILD_NUMBER} failed. Inspect logs at: ${env.BUILD_URL}",
                to: 'devops@expensetracker.dev'
            )
        }
    }
}
